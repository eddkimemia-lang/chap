import "server-only";
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/seo";
import { generateTicketNumber } from "@/lib/utils";

export async function createSupportTicket(input: {
  userId?: string | null;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  category?: string | null;
  orderId?: string | null;
  message: string;
  priority?: "LOW" | "NORMAL" | "HIGH" | "URGENT";
}): Promise<{ ok: boolean; ticketNumber?: string; error?: string }> {
  if (!input.name.trim() || !input.subject.trim() || input.message.trim().length < 10) {
    return { ok: false, error: "Please fill in your name, subject and a message of at least 10 characters" };
  }
  const ticket = await db.supportTicket.create({
    data: {
      number: generateTicketNumber(),
      userId: input.userId ?? null,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone?.trim() || null,
      subject: input.subject.trim(),
      category: input.category?.trim() || null,
      orderId: input.orderId ?? null,
      priority: input.priority ?? "NORMAL",
      messages: { create: { authorRole: "customer", body: input.message.trim() } },
    },
  });
  const settings = await getSettings();
  await notify({
    channel: "SYSTEM",
    to: settings.supportEmail,
    template: "support_new_ticket",
    subject: `New support ticket ${ticket.number}: ${ticket.subject}`,
    body: `Ticket ${ticket.number} from ${ticket.name} <${ticket.email}>\n\n${input.message.trim()}`,
  });
  return { ok: true, ticketNumber: ticket.number };
}

export async function addTicketMessage(
  ticketId: string,
  input: { body: string; authorId?: string | null; authorRole: string; internal?: boolean },
): Promise<{ ok: boolean; error?: string }> {
  if (!input.body.trim()) return { ok: false, error: "Message cannot be empty" };
  const ticket = await db.supportTicket.findUnique({ where: { id: ticketId } });
  if (!ticket) return { ok: false, error: "Ticket not found" };
  await db.ticketMessage.create({
    data: { ticketId, authorId: input.authorId ?? null, authorRole: input.authorRole, body: input.body.trim(), internal: input.internal ?? false },
  });
  const isStaff = input.authorRole !== "customer";
  if (isStaff && !input.internal) {
    if (ticket.status === "OPEN") await db.supportTicket.update({ where: { id: ticketId }, data: { status: "IN_PROGRESS" } });
    await notify({
      channel: "EMAIL",
      to: ticket.email,
      template: "support_reply",
      subject: `Re: ${ticket.subject} [${ticket.number}]`,
      body: `Hello ${ticket.name},\n\nOur support team replied to your ticket ${ticket.number}:\n\n${input.body.trim()}\n\nYou can view and reply from your account: ${siteUrl()}/account/support`,
      userId: ticket.userId,
    });
  } else if (!isStaff) {
    if (ticket.status === "RESOLVED" || ticket.status === "CLOSED") {
      await db.supportTicket.update({ where: { id: ticketId }, data: { status: "OPEN" } });
    }
  }
  return { ok: true };
}

export async function updateTicketStatus(ticketId: string, status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED", actorId?: string | null): Promise<void> {
  await db.supportTicket.update({
    where: { id: ticketId },
    data: { status, ...(status === "RESOLVED" ? { resolvedAt: new Date() } : {}), ...(actorId ? { assignedToId: actorId } : {}) },
  });
}
