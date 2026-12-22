import { NextResponse } from "next/server";
import { generateOrderDocumentForOrder, getAuthorizedOrderForDocument } from "@/modules/documents/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Download an order's branded PDF invoice or receipt.
 * GET /api/orders/[orderNumber]/document?type=invoice|receipt
 * Access: order owner, staff, guest order-access cookie, or a short-lived /track token.
 */
export async function GET(req: Request, { params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  const url = new URL(req.url);
  const type = url.searchParams.get("type") === "receipt" ? "receipt" : "invoice";
  const token = url.searchParams.get("token");
  const inline = url.searchParams.get("inline") === "1";

  const auth = await getAuthorizedOrderForDocument(orderNumber, { token });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const doc = await generateOrderDocumentForOrder(auth.order, type);
    const body = new Uint8Array(doc.pdf);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${doc.filename}"`,
        "Content-Length": String(body.byteLength),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[documents] PDF generation failed", err);
    return NextResponse.json({ error: "Could not generate the PDF document." }, { status: 500 });
  }
}
