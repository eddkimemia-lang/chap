import { NextResponse } from "next/server";
import { handleMpesaCallback } from "@/modules/payments/service";

export const dynamic = "force-dynamic";

/**
 * Safaricom Daraja STK Push callback endpoint.
 * URL to register: {MPESA_CALLBACK_BASE}/api/mpesa/callback
 *
 * The callback payload is untrusted input: handleMpesaCallback() verifies the
 * CheckoutRequestID, ResultCode === 0, a receipt number and that the paid amount
 * matches what we requested before marking an order paid. Idempotent for retries.
 */
export async function POST(req: Request) {
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  }

  try {
    const result = await handleMpesaCallback(payload);
    return NextResponse.json({ ResultCode: 0, ResultDesc: result.message });
  } catch (err) {
    console.error("[mpesa/callback] processing error", err);
    // 500 lets Safaricom retry the callback; processing is idempotent.
    return NextResponse.json({ ResultCode: 1, ResultDesc: "Temporary processing error" }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, message: "M-Pesa callback endpoint. Safaricom posts STK results here." });
}
