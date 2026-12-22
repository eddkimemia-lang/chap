import "server-only";
import { BRAND_SIGNATURE, notify, type SendResult } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/seo";
import { formatKES } from "@/lib/money";
import { createEmailVerificationToken } from "@/lib/verification-token";

type VerificationUser = {
  id: string;
  name: string;
  email: string;
  referralCode?: string | null;
  welcomeCouponCode?: string | null;
};

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function expiryDate(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60_000).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
}

/** Responsive, table-based transactional email shell with CHAP branding. */
function emailShell(input: { preheader: string; heading: string; intro: string; bodyHtml: string; footerNote?: string }): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>${esc(input.heading)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#101828;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(input.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0a0f1c;padding:22px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:24px;font-weight:900;letter-spacing:-0.5px;color:#ffffff;">CHAP<span style="color:#fc1424;">.</span></td>
                  <td align="right" style="font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#8aa9ff;">Super Deals. Smart Shopping.</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px 8px 28px;">
              <h1 style="margin:0 0 10px 0;font-size:22px;line-height:1.3;font-weight:800;color:#101828;">${esc(input.heading)}</h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:#475569;">${input.intro}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px 28px 28px;font-size:14px;line-height:1.65;color:#334155;">
              ${input.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 28px;font-size:12px;line-height:1.6;color:#64748b;">
              ${input.footerNote ? `<p style="margin:0 0 8px 0;">${input.footerNote}</p>` : ""}
              <p style="margin:0;">CHAP Kenya · Super Deals. Smart Shopping. · <a href="${siteUrl()}" style="color:#0044d0;text-decoration:none;font-weight:600;">chap.co.ke</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buttonHtml(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0;"><tr><td style="border-radius:8px;background:#0044d0;"><a href="${href}" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:800;color:#ffffff;text-decoration:none;border-radius:8px;">${esc(label)}</a></td></tr></table>`;
}

function couponBoxHtml(input: { code: string; pct: number; minSpendCents: number; maxDiscountCents: number; days: number; boosted?: boolean }): string {
  const minSpend = formatKES(input.minSpendCents);
  const cap = input.maxDiscountCents > 0 ? ` Maximum discount ${formatKES(input.maxDiscountCents)}.` : "";
  return `<div style="margin:18px 0;padding:16px 18px;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:10px;">
    <p style="margin:0 0 6px 0;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#15803d;">${input.boosted ? "Your referred-friend welcome offer" : "Your welcome discount"}</p>
    <p style="margin:0 0 8px 0;font-size:15px;color:#14532d;"><strong>${input.pct}% off your first order</strong> when you spend ${minSpend} or more.${esc(cap)}</p>
    <p style="margin:0;font-size:13px;color:#166534;">Use code at checkout: <span style="display:inline-block;padding:4px 10px;background:#0a0f1c;color:#ffffff;border-radius:6px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:14px;font-weight:800;letter-spacing:1px;">${esc(input.code)}</span></p>
    <p style="margin:8px 0 0 0;font-size:12px;color:#166534;">Valid until ${esc(expiryDate(input.days))}. One use per customer; first order only.</p>
  </div>`;
}

function referralBoxHtml(input: { referralCode: string; rewardCents: number; minSpendCents: number; friendPct: number }): string {
  const link = `${siteUrl()}/register?ref=${encodeURIComponent(input.referralCode)}`;
  return `<div style="margin:18px 0;padding:16px 18px;border:1px solid #dbeafe;background:#eff6ff;border-radius:10px;">
    <p style="margin:0 0 6px 0;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#1d4ed8;">Give ${input.friendPct}% off. Get ${formatKES(input.rewardCents)}.</p>
    <p style="margin:0 0 8px 0;font-size:14px;color:#1e3a8a;">Share your personal referral link. When a friend joins and their first order is delivered, you get a <strong>${formatKES(input.rewardCents)} coupon</strong> (min. spend ${formatKES(input.minSpendCents)}).</p>
    <p style="margin:0;font-size:13px;color:#1e40af;">Your link: <a href="${link}" style="color:#0044d0;font-weight:700;word-break:break-all;">${link}</a></p>
  </div>`;
}

function referralCodeOf(user: VerificationUser): string | null {
  return user.referralCode?.trim() || null;
}

/** Send the registration verification email, including the welcome discount and referral link. */
export async function sendVerificationEmail(user: VerificationUser, opts: { referredByName?: string | null } = {}): Promise<SendResult> {
  const settings = await getSettings();
  const token = createEmailVerificationToken(user.id, user.email);
  const verifyUrl = `${siteUrl()}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
  const couponCode = user.welcomeCouponCode;
  const isReferred = !!opts.referredByName;
  const welcomePct = isReferred ? settings.referralFriendDiscountPct : settings.welcomeDiscountPct;
  const referralCode = referralCodeOf(user);

  const blocks = [
    buttonHtml(verifyUrl, "Verify my email address"),
    `<p style="margin:0 0 6px 0;font-size:13px;color:#64748b;">Button not working? Copy and paste this link into your browser:<br /><a href="${verifyUrl}" style="color:#0044d0;word-break:break-all;">${verifyUrl}</a></p>`,
    `<p style="margin:16px 0 0 0;font-size:13px;color:#64748b;">This link expires in 24 hours. If you didn't create a CHAP account, you can safely ignore this email.</p>`,
  ];
  if (isReferred && opts.referredByName) {
    blocks.unshift(`<p style="margin:0 0 10px 0;">You joined CHAP through <strong>${esc(opts.referredByName)}</strong>'s referral link — your welcome discount has been boosted.</p>`);
  }
  if (couponCode && welcomePct > 0) {
    blocks.unshift(
      couponBoxHtml({
        code: couponCode,
        pct: welcomePct,
        minSpendCents: settings.welcomeMinSubtotalCents,
        maxDiscountCents: settings.welcomeMaxDiscountCents,
        days: settings.welcomeCouponDays,
        boosted: isReferred,
      }),
    );
  }
  if (referralCode && settings.referralEnabled) {
    blocks.push(referralBoxHtml({ referralCode, rewardCents: settings.referralRewardCents, minSpendCents: settings.referralRewardMinSpendCents, friendPct: settings.referralFriendDiscountPct }));
  }

  const bodyHtml = blocks.join("\n");
  const html = emailShell({
    preheader: `Verify your email to unlock your CHAP welcome discount${couponCode ? ` (${couponCode})` : ""}.`,
    heading: `Welcome to CHAP, ${user.name.split(" ")[0]}!`,
    intro: "One quick step: confirm your email address so we can keep your account secure and send your order updates.",
    bodyHtml,
    footerNote: "You received this email because you created a CHAP account.",
  });

  const textLines = [
    `Hi ${user.name},`,
    "",
    "Welcome to CHAP! Please verify your email address to secure your account:",
    verifyUrl,
    "",
    "This link expires in 24 hours. If you didn't create a CHAP account, ignore this email.",
  ];
  if (isReferred && opts.referredByName) textLines.push("", `You joined through ${opts.referredByName}'s referral link — your welcome discount has been boosted.`);
  if (couponCode && welcomePct > 0) {
    textLines.push(
      "",
      `Your welcome discount: ${welcomePct}% off your first order (min. spend ${formatKES(settings.welcomeMinSubtotalCents)}${settings.welcomeMaxDiscountCents > 0 ? `, max discount ${formatKES(settings.welcomeMaxDiscountCents)}` : ""}).`,
      `Use code ${couponCode} at checkout. Valid until ${expiryDate(settings.welcomeCouponDays)}.`,
    );
  }
  if (referralCode && settings.referralEnabled) {
    textLines.push(
      "",
      `Give ${settings.referralFriendDiscountPct}% off, get ${formatKES(settings.referralRewardCents)}: share your referral link and earn a reward coupon when a friend's first order is delivered:`,
      `${siteUrl()}/register?ref=${referralCode}`,
    );
  }
  textLines.push(BRAND_SIGNATURE);

  return notify({
    channel: "EMAIL",
    to: user.email,
    userId: user.id,
    template: "email_verification",
    subject: couponCode ? "Verify your email — your CHAP welcome discount is inside" : "Verify your email address — CHAP",
    body: textLines.join("\n"),
    html,
  });
}

/** Send a confirmation once the customer clicks the verification link. */
export async function sendVerifiedWelcomeEmail(user: VerificationUser): Promise<SendResult> {
  const settings = await getSettings();
  const couponCode = user.welcomeCouponCode;
  const referralCode = referralCodeOf(user);
  const bodyHtml = [
    `<p style="margin:0 0 10px 0;">Your email address is verified. Your CHAP account is ready — faster checkout, order tracking, wishlists and loyalty points are all unlocked.</p>`,
    buttonHtml(`${siteUrl()}/account`, "Go to my account"),
    couponCode
      ? `<div style="margin:18px 0;padding:14px 16px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:10px;"><p style="margin:0 0 6px 0;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#64748b;">Welcome discount</p><p style="margin:0;">Use code <span style="display:inline-block;padding:3px 8px;background:#0a0f1c;color:#ffffff;border-radius:6px;font-family:ui-monospace,Menlo,monospace;font-weight:800;letter-spacing:1px;">${esc(couponCode)}</span> at checkout for ${settings.welcomeDiscountPct}% off your first order.</p></div>`
      : "",
    referralCode && settings.referralEnabled
      ? referralBoxHtml({ referralCode, rewardCents: settings.referralRewardCents, minSpendCents: settings.referralRewardMinSpendCents, friendPct: settings.referralFriendDiscountPct })
      : "",
  ].join("\n");
  const html = emailShell({
    preheader: "Your CHAP email is verified. Start shopping Super Deals.",
    heading: "Email verified — you're all set!",
    intro: `Thanks ${user.name.split(" ")[0]}, your email address is confirmed.`,
    bodyHtml,
  });
  const text = [
    `Hi ${user.name},`,
    "",
    "Your CHAP email address is verified. Your account is ready.",
    `${siteUrl()}/account`,
    couponCode ? `Welcome discount code: ${couponCode}` : "",
    referralCode && settings.referralEnabled ? `Share your referral link: ${siteUrl()}/register?ref=${referralCode}` : "",
  ]
    .filter(Boolean)
    .join("\n") + BRAND_SIGNATURE;
  return notify({
    channel: "EMAIL",
    to: user.email,
    userId: user.id,
    template: "welcome_verified",
    subject: "Your CHAP email is verified — welcome!",
    body: text,
    html,
  });
}

/** Notify a referrer that their friend's first order was delivered and their reward coupon is ready. */
export async function sendReferralRewardEmail(input: {
  referrer: { id: string; name: string; email: string };
  friendName: string;
  rewardCouponCode: string;
  rewardCents: number;
  minSpendCents: number;
  expiryDays: number;
}): Promise<SendResult> {
  const { referrer, rewardCouponCode, rewardCents, minSpendCents, expiryDays } = input;
  const bodyHtml = [
    `<p style="margin:0 0 10px 0;">Great news — <strong>${esc(input.friendName)}</strong> joined CHAP with your referral link and their first order has been delivered. Your reward is ready!</p>`,
    `<div style="margin:18px 0;padding:16px 18px;border:1px solid #fde68a;background:#fffbeb;border-radius:10px;">
      <p style="margin:0 0 6px 0;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#b45309;">Your referral reward</p>
      <p style="margin:0 0 8px 0;font-size:18px;font-weight:800;color:#78350f;">${formatKES(rewardCents)} off your next order</p>
      <p style="margin:0;font-size:13px;color:#92400e;">Use code <span style="display:inline-block;padding:4px 10px;background:#0a0f1c;color:#ffffff;border-radius:6px;font-family:ui-monospace,Menlo,monospace;font-weight:800;letter-spacing:1px;">${esc(rewardCouponCode)}</span> at checkout. Minimum spend ${formatKES(minSpendCents)} · valid until ${esc(expiryDate(expiryDays))}.</p>
    </div>`,
    buttonHtml(`${siteUrl()}/products`, "Shop with my reward"),
    `<p style="margin:0;font-size:13px;color:#64748b;">Keep sharing your referral link to earn more rewards: <a href="${siteUrl()}/account/referrals" style="color:#0044d0;font-weight:600;">View your referrals</a>.</p>`,
  ].join("\n");
  const html = emailShell({
    preheader: `You earned ${formatKES(rewardCents)} off — your referral reward is ready.`,
    heading: `You've earned ${formatKES(rewardCents)} off!`,
    intro: `Hi ${referrer.name.split(" ")[0]}, thanks for inviting a friend to CHAP.`,
    bodyHtml,
  });
  const text = [
    `Hi ${referrer.name},`,
    "",
    `${input.friendName} joined CHAP with your referral link and their first order was delivered.`,
    `Your reward: ${formatKES(rewardCents)} off your next order (min. spend ${formatKES(minSpendCents)}).`,
    `Coupon code: ${rewardCouponCode}`,
    `Valid until ${expiryDate(expiryDays)}.`,
    `${siteUrl()}/products`,
  ].join("\n") + BRAND_SIGNATURE;
  return notify({
    channel: "EMAIL",
    to: referrer.email,
    userId: referrer.id,
    template: "referral_reward",
    subject: `You've earned ${formatKES(rewardCents)} off — referral reward ready`,
    body: text,
    html,
  });
}
