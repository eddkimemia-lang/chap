import "server-only";
import type { NotificationChannel, NotificationStatus } from "@prisma/client";
import { db } from "./db";

export type NotifyAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

export type NotifyInput = {
  channel: NotificationChannel;
  to: string;
  subject?: string;
  body: string;
  /** Optional HTML version for email clients; `body` stays the plain-text fallback. */
  html?: string;
  /** Optional email attachments (e.g. invoice/receipt PDFs). */
  attachments?: NotifyAttachment[];
  template: string;
  userId?: string | null;
  orderId?: string | null;
};

export type SendResult = { ok: boolean; provider: string; error?: string };

async function sendEmail(
  to: string,
  subject: string,
  body: string,
  html?: string,
  attachments?: NotifyAttachment[],
): Promise<SendResult> {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, SMTP_SECURE } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
    const attachNote = attachments?.length
      ? `\n[attachments: ${attachments.map((a) => a.filename).join(", ")}]`
      : "";
    console.info(`[notify:email:console] to=${to} subject="${subject}"${attachNote}\n${body}`);
    return { ok: true, provider: "console" };
  }
  try {
    const nodemailer = (await import("nodemailer")).default;
    const port = Number(SMTP_PORT || 587);
    const transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: SMTP_SECURE ? SMTP_SECURE === "true" : port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transport.sendMail({
      from: SMTP_FROM || "CHAP <no-reply@chap.co.ke>",
      to,
      subject,
      text: body,
      ...(html ? { html } : {}),
      ...(attachments?.length
        ? {
            attachments: attachments.map((a) => ({
              filename: a.filename,
              content: a.content,
              contentType: a.contentType ?? "application/pdf",
            })),
          }
        : {}),
    });
    return { ok: true, provider: "smtp" };
  } catch (err) {
    return { ok: false, provider: "smtp", error: (err as Error).message };
  }
}

async function sendSms(to: string, body: string): Promise<SendResult> {
  const { AT_USERNAME, AT_API_KEY, AT_SENDER_ID } = process.env;
  if (!AT_USERNAME || !AT_API_KEY) {
    console.info(`[notify:sms:console] to=${to} body="${body}"`);
    return { ok: true, provider: "console" };
  }
  try {
    const endpoint =
      AT_USERNAME === "sandbox"
        ? "https://api.sandbox.africastalking.com/version1/messaging"
        : "https://api.africastalking.com/version1/messaging";
    const params = new URLSearchParams({ username: AT_USERNAME, to: `+${to.replace(/\D/g, "")}`, message: body });
    if (AT_SENDER_ID) params.set("from", AT_SENDER_ID);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        apiKey: AT_API_KEY,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: params.toString(),
    });
    if (!res.ok) return { ok: false, provider: "africastalking", error: `HTTP ${res.status}` };
    return { ok: true, provider: "africastalking" };
  } catch (err) {
    return { ok: false, provider: "africastalking", error: (err as Error).message };
  }
}

async function sendWhatsApp(to: string, body: string): Promise<SendResult> {
  const { WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN } = process.env;
  if (!WHATSAPP_PHONE_NUMBER_ID || !WHATSAPP_ACCESS_TOKEN) {
    console.info(`[notify:whatsapp:console] to=${to} body="${body}"`);
    return { ok: true, provider: "console" };
  }
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to.replace(/\D/g, ""),
        type: "text",
        text: { body },
      }),
    });
    if (!res.ok) return { ok: false, provider: "meta", error: `HTTP ${res.status}: ${await res.text()}` };
    return { ok: true, provider: "meta" };
  } catch (err) {
    return { ok: false, provider: "meta", error: (err as Error).message };
  }
}

/**
 * Send a notification through the configured provider and persist an audit row.
 * When a provider is not configured the message is logged to the server console
 * (provider = "console") so development flows remain observable.
 */
export async function notify(input: NotifyInput): Promise<SendResult> {
  let result: SendResult = { ok: true, provider: "system" };
  if (input.channel === "EMAIL") {
    result = await sendEmail(input.to, input.subject ?? "CHAP", input.body, input.html, input.attachments);
  } else if (input.channel === "SMS") {
    result = await sendSms(input.to, input.body);
  } else if (input.channel === "WHATSAPP") {
    result = await sendWhatsApp(input.to, input.body);
  }
  const status: NotificationStatus = result.ok ? "SENT" : "FAILED";
  try {
    await db.notification.create({
      data: {
        channel: input.channel,
        template: input.template,
        to: input.to,
        subject: input.subject ?? null,
        body: input.body,
        status,
        provider: result.provider,
        error: result.error ?? null,
        userId: input.userId ?? null,
        orderId: input.orderId ?? null,
        sentAt: result.ok ? new Date() : null,
      },
    });
  } catch (err) {
    console.error("[notify] failed to persist notification", err);
  }
  return result;
}

export const BRAND_SIGNATURE = "\n\n— CHAP | Super Deals. Smart Shopping.\nhttps://chap.co.ke";
