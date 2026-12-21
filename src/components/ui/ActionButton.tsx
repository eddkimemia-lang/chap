"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "./Button";
import type { ActionState } from "@/lib/form";
import { cn } from "@/lib/utils";

/**
 * One-click button bound to a server action. Builds FormData from `payload`,
 * shows a toast when the action reports an error, and refreshes on success.
 */
export function ActionButton({
  action,
  payload,
  label,
  confirm: confirmText,
  variant = "outline",
  size = "sm",
  className,
  title,
  icon,
  disabled,
  refreshOnSuccess = true,
  onSuccess,
}: {
  action: (formData: FormData) => Promise<ActionState>;
  payload?: Record<string, string | number | boolean | null | undefined>;
  label: ReactNode;
  confirm?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  title?: string;
  icon?: ReactNode;
  disabled?: boolean;
  refreshOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const click = () => {
    if (pending) return;
    if (confirmText && !window.confirm(confirmText)) return;
    const fd = new FormData();
    for (const [k, v] of Object.entries(payload ?? {})) {
      if (v === undefined || v === null) continue;
      fd.set(k, typeof v === "boolean" ? (v ? "true" : "false") : String(v));
    }
    startTransition(async () => {
      try {
        const res = await action(fd);
        if (res && !res.ok) {
          setToast({ ok: false, text: res.message });
        } else {
          if (res?.message) setToast({ ok: true, text: res.message });
          if (refreshOnSuccess) router.refresh();
          onSuccess?.();
        }
      } catch (err) {
        setToast({ ok: false, text: err instanceof Error ? err.message : "Something went wrong" });
      }
    });
  };

  return (
    <>
      <button type="button" onClick={click} disabled={pending || disabled} title={title} className={buttonClasses(variant, size, cn("disabled:opacity-60", className))}>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : icon}
        {label}
      </button>
      {toast && (
        <div
          role="status"
          className={cn(
            "fixed bottom-5 right-5 z-[120] max-w-sm rounded-xl px-4 py-3 text-sm font-semibold shadow-pop",
            toast.ok ? "bg-ink-950 text-white" : "bg-red-600 text-white",
          )}
        >
          {toast.text}
        </div>
      )}
    </>
  );
}
