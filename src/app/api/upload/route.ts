import { NextResponse } from "next/server";
import { getApiUser, STAFF_ROLES } from "@/lib/auth";
import { MAX_UPLOAD_BYTES, uploadFile } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Staff-only image upload. Multipart field name: "file". Returns { ok, url, provider }. */
export async function POST(req: Request) {
  const user = await getApiUser(STAFF_ROLES);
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
    return NextResponse.json({ ok: false, error: "File is too large (maximum 6 MB)" }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await uploadFile({ buffer, contentType: file.type || "application/octet-stream" });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, url: result.url, provider: result.provider });
}
