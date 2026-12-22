"use client";

import { useId, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, ImagePlus, Link2, Loader2, Star, Trash2, UploadCloud } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const COMPRESSIBLE = new Set(["image/jpeg", "image/png", "image/webp"]);

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read this image file."));
    };
    img.src = objectUrl;
  });
}

/** Resize/compress large photos in the browser so uploads stay fast on mobile networks. */
async function prepareImage(file: File): Promise<File> {
  if (!COMPRESSIBLE.has(file.type)) return file;
  if (file.size <= 350 * 1024) return file;
  try {
    const img = await loadImage(file);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}

export function ImageUploader({
  name,
  label,
  hint,
  defaultValue,
  single = false,
  maxImages = 8,
  disabled = false,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string | null;
  single?: boolean;
  maxImages?: number;
  disabled?: boolean;
}) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const limit = single ? 1 : Math.max(1, maxImages);
  const [urls, setUrls] = useState<string[]>(() => {
    const initial = String(defaultValue ?? "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    return single ? initial.slice(0, 1) : initial.slice(0, limit);
  });
  const [urlText, setUrlText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addFiles = async (fileList: FileList | File[] | null) => {
    if (disabled || uploading || !fileList) return;
    let incoming = Array.from(fileList);
    if (incoming.length === 0) return;
    setError(null);

    const start = single ? [] : urls;
    if (!single && start.length >= limit) {
      setError(`You can add up to ${limit} images. Remove one first to upload another.`);
      return;
    }
    const room = limit - start.length;
    if (incoming.length > room) {
      incoming = incoming.slice(0, room);
      setError(`Only ${room} more image${room === 1 ? "" : "s"} can be added (maximum ${limit}).`);
    }

    setUploading(true);
    let next = [...start];
    try {
      for (const original of incoming) {
        try {
          if (!ALLOWED_MIME.has(original.type)) {
            throw new Error(`${original.name}: use a JPG, PNG, WebP, GIF or AVIF image.`);
          }
          if (original.size > MAX_BYTES * 2 && !COMPRESSIBLE.has(original.type)) {
            throw new Error(`${original.name} is too large (maximum 4 MB).`);
          }
          const prepared = await prepareImage(original);
          if (prepared.size > MAX_BYTES) {
            throw new Error(`${original.name} is still larger than 4 MB after optimisation.`);
          }
          const body = new FormData();
          body.append("file", prepared, prepared.name);
          const res = await fetch("/api/upload", { method: "POST", body });
          const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
          if (res.status === 401 || res.status === 403) {
            throw new Error("Your session has expired. Sign in again to upload images.");
          }
          if (!res.ok || !data.url) throw new Error(data.error || `${original.name} could not be uploaded.`);
          next = single ? [data.url] : [...next, data.url].slice(0, limit);
          setUrls(next);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not upload this image.");
        }
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const addUrl = () => {
    const value = urlText.trim();
    if (!value) return;
    if (!/^(https?:\/\/|\/)/i.test(value)) {
      setError("Enter a valid image URL starting with https:// or /.");
      return;
    }
    if (urls.includes(value)) {
      setError("That image URL is already in the list.");
      return;
    }
    if (!single && urls.length >= limit) {
      setError(`You can add up to ${limit} images.`);
      return;
    }
    setUrls(single ? [value] : [...urls, value]);
    setUrlText("");
    setError(null);
  };

  const removeAt = (index: number) => {
    setUrls((prev) => prev.filter((_, i) => i !== index));
    setError(null);
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= urls.length) return;
    setUrls((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const makeMain = (index: number) => {
    if (index <= 0) return;
    setUrls((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.unshift(item);
      return copy;
    });
  };

  const hiddenValue = single ? urls[0] ?? "" : urls.join("\n");

  return (
    <div className="min-w-0">
      <input type="hidden" name={name} value={hiddenValue} />
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="label !mb-0">
          {label}
        </label>
        <span className="text-[11px] font-semibold text-ink-400">
          {urls.length} image{urls.length === 1 ? "" : "s"}
          {!single ? ` / ${limit} max` : ""}
        </span>
      </div>

      {urls.length > 0 && (
        <div className={cn("mb-3 grid gap-3", single ? "grid-cols-1 sm:max-w-xs" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4")}>
          {urls.map((url, index) => (
            <div
              key={`${url}-${index}`}
              className={cn(
                "overflow-hidden rounded-xl border bg-ink-50",
                !single && index === 0 ? "border-brand-500 ring-2 ring-brand-500/15" : "border-ink-200",
              )}
            >
              <div className="relative aspect-square">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={single ? label : `${label} ${index + 1}`} className="h-full w-full object-cover" />
                {!single && index === 0 && (
                  <span className="absolute left-1.5 top-1.5 rounded-md bg-brand-600 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow">
                    Main
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeAt(index)}
                  disabled={disabled || uploading}
                  aria-label={`Remove image ${index + 1}`}
                  className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg bg-white/95 text-ink-600 shadow transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              {!single && (
                <div className="flex items-center justify-between gap-1 border-t border-ink-100 bg-white px-1.5 py-1">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => move(index, -1)}
                      disabled={index === 0 || disabled || uploading}
                      aria-label="Move image earlier"
                      className="grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-ink-50 hover:text-ink-900 disabled:opacity-30"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      disabled={index === urls.length - 1 || disabled || uploading}
                      aria-label="Move image later"
                      className="grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-ink-50 hover:text-ink-900 disabled:opacity-30"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {index > 0 ? (
                    <button
                      type="button"
                      onClick={() => makeMain(index)}
                      disabled={disabled || uploading}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-bold text-brand-600 hover:bg-brand-50 disabled:opacity-50"
                    >
                      <Star className="h-3 w-3" /> Make main
                    </button>
                  ) : (
                    <span className="px-1.5 text-[10px] font-semibold text-ink-400">Shown first</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !uploading) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-5 text-center transition",
          dragOver ? "border-brand-500 bg-brand-50/70" : "border-ink-200 bg-ink-50/40 hover:border-ink-300 hover:bg-ink-50",
          (disabled || uploading) && "cursor-wait opacity-70",
        )}
      >
        <input
          ref={fileRef}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          multiple={!single}
          disabled={disabled || uploading}
          onChange={(e) => void addFiles(e.target.files)}
          className="sr-only"
        />
        {uploading ? (
          <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
        ) : urls.length > 0 ? (
          <ImagePlus className="h-6 w-6 text-brand-600" />
        ) : (
          <UploadCloud className="h-6 w-6 text-brand-600" />
        )}
        <span className="text-sm font-extrabold text-ink-900">
          {uploading ? "Uploading image…" : urls.length > 0 && single ? "Replace image" : urls.length > 0 ? "Upload more images" : "Click to upload or drag & drop"}
        </span>
        <span className="text-[11px] leading-relaxed text-ink-500">
          JPG, PNG, WebP, GIF or AVIF · up to 4 MB each. Large photos are automatically resized for fast loading.
        </span>
      </label>

      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            value={urlText}
            onChange={(e) => setUrlText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addUrl();
              }
            }}
            placeholder="Or paste an image URL (https://… or /products/…)"
            className="input pl-9"
            aria-label="Image URL"
            disabled={disabled || uploading}
          />
        </div>
        <button
          type="button"
          onClick={addUrl}
          disabled={disabled || uploading || !urlText.trim()}
          className={buttonClasses("outline", "md", "shrink-0")}
        >
          Add URL
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
        </p>
      )}
      {hint && <p className="mt-1.5 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}
