import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { verifyEmailVerificationToken } from "@/lib/verification-token";
import { sendVerifiedWelcomeEmail } from "@/modules/auth/emails";

export const dynamic = "force-dynamic";

/** Target of the "Verify my email address" link in registration emails. */
export async function GET(req: NextRequest) {
  const toStatus = (status: string) => NextResponse.redirect(new URL(`/verify-email?status=${status}`, req.url));
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const verified = verifyEmailVerificationToken(token);
  if (!verified) return toStatus("invalid");

  try {
    const user = await db.user.findUnique({
      where: { id: verified.userId },
      select: { id: true, name: true, email: true, role: true, status: true, emailVerifiedAt: true, referralCode: true, welcomeCouponCode: true },
    });
    if (!user || user.status !== "ACTIVE" || user.email.toLowerCase() !== verified.email.toLowerCase()) return toStatus("invalid");
    if (user.emailVerifiedAt) return toStatus("already");

    const now = new Date();
    const updated = await db.user.updateMany({
      where: { id: user.id, emailVerifiedAt: null },
      data: { emailVerifiedAt: now },
    });
    if (updated.count === 0) return toStatus("already");

    await logAudit({
      actor: { id: user.id, name: user.name, role: user.role },
      action: "auth.email_verified",
      entity: "User",
      entityId: user.id,
      meta: { email: user.email },
    });

    const { id, name, email, referralCode, welcomeCouponCode } = user;
    after(() => sendVerifiedWelcomeEmail({ id, name, email, referralCode, welcomeCouponCode }).catch((err) => console.error("[auth] verified welcome email failed", err)));

    return toStatus("success");
  } catch (err) {
    console.error("[auth] verify email failed", err);
    return toStatus("error");
  }
}
