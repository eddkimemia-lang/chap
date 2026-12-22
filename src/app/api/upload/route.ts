import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { getApiUser, STAFF_ROLES } from "@/lib/auth";
import { MAX_UPLOAD_BYTES, uploadFile } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UPLOAD_ROLES: Role[] = [...STAFF_ROLES, "SUPPLIER"];

/** Image upload for staff and suppliers. Multipart field name: "file". Returns { ok, url, provider }. */
export async function POST(req: Request) {
  const user = await getApiUser(UPLOAD_ROLES);
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Expected multipart form data" }, { status: 400 });
  }

  const file = form.get("file");
  if (!file || typeof file === "string") {
    return NextResponse.json({ ok: false, error: "No file provided (field name must be 'file')" }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ ok: false, error: "File is too large (maximum 4 MB)" }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await uploadFile({
    buffer,
    contentType: file.type || "application/octet-stream",
    filename: typeof file.name === "string" ? file.name : null,
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, url: result.url, provider: result.provider });
}
