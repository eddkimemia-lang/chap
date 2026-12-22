import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Serve an uploaded media asset stored in the database. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{6,64}$/.test(id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const asset = await db.mediaAsset.findUnique({
    where: { id },
    select: { data: true, mimeType: true, size: true },
  });
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = new Uint8Array(asset.data);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(asset.size || body.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
