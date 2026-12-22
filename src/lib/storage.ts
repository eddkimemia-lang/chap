import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { db } from "./db";

/**
 * Storage adapter for uploaded media (product images, banners, proof of delivery).
 * Uses any S3-compatible bucket when S3_* env vars are configured (AWS S3, Cloudflare R2,
 * MinIO, Backblaze B2, DigitalOcean Spaces…) via a dependency-free SigV4 PUT request.
 * Without S3 the image is stored in the database and served from /api/media/[id], so
 * uploads persist on serverless hosts such as Vercel too.
 */

export type UploadResult = { ok: true; url: string; provider: "s3" | "database" } | { ok: false; error: string };

export function isS3Configured(): boolean {
  const e = process.env;
  return !!(e.S3_BUCKET && e.S3_ACCESS_KEY_ID && e.S3_SECRET_ACCESS_KEY && (e.S3_ENDPOINT || e.S3_REGION));
}

const ALLOWED: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

// Stay under serverless request body limits (Vercel caps at ~4.5 MB).
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

export function extensionForMime(mime: string): string | null {
  return ALLOWED[mime.toLowerCase()] ?? null;
}

function buildKey(ext: string): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `uploads/${y}/${m}/${randomBytes(10).toString("hex")}.${ext}`;
}

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function encodeKeyPath(key: string): string {
  return key
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

async function putS3(key: string, body: Buffer, contentType: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const e = process.env;
  const endpoint = (e.S3_ENDPOINT || `https://s3.${e.S3_REGION || "us-east-1"}.amazonaws.com`).replace(/\/$/, "");
  const region = e.S3_REGION || "us-east-1";
  const bucket = e.S3_BUCKET!;
  const accessKey = e.S3_ACCESS_KEY_ID!;
  const secretKey = e.S3_SECRET_ACCESS_KEY!;

  const url = new URL(`${endpoint}/${bucket}/${encodeKeyPath(key)}`);
  const host = url.host;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); // YYYYMMDDTHHMMSSZ
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body);

  const canonicalHeaders =
    `content-type:${contentType}\n` + `host:${host}\n` + `x-amz-content-sha256:${payloadHash}\n` + `x-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = ["PUT", url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");

  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const kDate = hmac(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  try {
    const res = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
        "x-amz-content-sha256": payloadHash,
        "x-amz-date": amzDate,
        Authorization: authorization,
      },
      body: new Uint8Array(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, error: `Storage rejected the upload (${res.status})${text ? `: ${text.slice(0, 200)}` : ""}` };
    }
  } catch (err) {
    return { ok: false, error: `Could not reach object storage: ${err instanceof Error ? err.message : "unknown error"}` };
  }

  const publicBase = (e.S3_PUBLIC_BASE_URL || `${endpoint}/${bucket}`).replace(/\/$/, "");
  return { ok: true, url: `${publicBase}/${encodeKeyPath(key)}` };
}

export async function uploadFile(input: { buffer: Buffer; contentType: string; filename?: string | null }): Promise<UploadResult> {
  const contentType = input.contentType.toLowerCase().split(";")[0].trim();
  const ext = extensionForMime(contentType);
  if (!ext) return { ok: false, error: "Unsupported file type. Upload a JPG, PNG, WebP, GIF or AVIF image." };
  if (input.buffer.length === 0) return { ok: false, error: "The file is empty." };
  if (input.buffer.length > MAX_UPLOAD_BYTES) return { ok: false, error: "File is too large (maximum 4 MB)." };

  if (isS3Configured()) {
    const key = buildKey(ext);
    const res = await putS3(key, input.buffer, contentType);
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true, url: res.url, provider: "s3" };
  }

  // Database-backed media library (works locally and on serverless hosts like Vercel).
  try {
    const asset = await db.mediaAsset.create({
      data: {
        filename: input.filename?.trim().slice(0, 180) || null,
        mimeType: contentType,
        size: input.buffer.length,
        data: input.buffer,
      },
      select: { id: true },
    });
    return { ok: true, url: `/api/media/${asset.id}`, provider: "database" };
  } catch (err) {
    return { ok: false, error: `Could not save the image: ${err instanceof Error ? err.message : "unknown error"}` };
  }
}
