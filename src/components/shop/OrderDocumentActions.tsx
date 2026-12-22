"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Download, FileText, Loader2, Mail, Receipt } from "lucide-react";
import { emailOrderDocumentAction } from "@/app/actions/documents";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export function OrderDocumentActions({
  orderNumber,
  email,
  isPaid,
  accessToken,
  staff = false,
  className,
}: {
  orderNumber: string;
  email: string;
  isPaid: boolean;
  /** Short-lived token for guests who verified the order via /track. */
  accessToken?: string | null;
  staff?: boolean;
  className?: string;
}) {
  const [pendingType, setPendingType] = useState<"invoice" | "receipt" | null>(null);
  const [, startTransition] = useTransition();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const tokenQuery = accessToken ? `&token=${encodeURIComponent(accessToken)}` : "";
  const downloadUrl = (type: "invoice" | "receipt") =>
    `/api/orders/${encodeURIComponent(orderNumber)}/document?type=${type}${tokenQuery}`;

  const emailDocument = (type: "invoice" | "receipt") => {
    setNotice(null);
    setPendingType(type);
    startTransition(async () => {
      try {
        const res = await emailOrderDocumentAction(orderNumber, type, accessToken ?? null);
        setNotice({ ok: res.ok, text: res.message });
      } catch {
        setNotice({ ok: false, text: "We couldn't send the email right now. Please download the PDF instead." });
      } finally {
        setPendingType(null);
      }
    });
  };

  return (
    <section className={cn("rounded-2xl border border-ink-100 bg-white p-5 shadow-card", className)} aria-label="Invoice and receipt PDFs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <FileText className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-ink-900">Invoice &amp; receipt</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
              Branded PDFs with the CHAP logo letterhead. Download instantly or email to{" "}
              <strong className="font-semibold text-ink-700">{email}</strong>.
            </p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide",
            isPaid ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700",
          )}
        >
          {isPaid ? "Paid" : "Not paid"}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <a href={downloadUrl("invoice")} download className={buttonClasses("outline", "md", "w-full !px-3")} title="Download invoice PDF">
          <Download className="h-4 w-4 shrink-0" /> Invoice PDF
        </a>
        <a href={downloadUrl("receipt")} download className={buttonClasses("outline", "md", "w-full !px-3")} title="Download receipt PDF">
          <Download className="h-4 w-4 shrink-0" /> Receipt PDF
        </a>
        <button
          type="button"
          onClick={() => emailDocument("invoice")}
          disabled={pendingType !== null}
          className={buttonClasses("primary", "md", "w-full !px-3")}
          aria-label={staff ? "Email invoice to customer" : "Email invoice"}
        >
          {pendingType === "invoice" ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Mail className="h-4 w-4 shrink-0" />}
          {pendingType === "invoice" ? "Sending…" : "Email invoice"}
        </button>
        <button
          type="button"
          onClick={() => emailDocument("receipt")}
          disabled={pendingType !== null}
          className={buttonClasses("primary", "md", "w-full !px-3")}
          aria-label={staff ? "Email receipt to customer" : "Email receipt"}
        >
          {pendingType === "receipt" ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Receipt className="h-4 w-4 shrink-0" />}
          {pendingType === "receipt" ? "Sending…" : "Email receipt"}
        </button>
      </div>

      {notice && (
        <p
          role="status"
          aria-live="polite"
          className={cn(
            "mt-3 flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold",
            notice.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700",
          )}
        >
          {notice.ok ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
          <span>{notice.text}</span>
        </p>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-ink-400">
        The PDF is generated on demand and clearly shows <strong className="font-bold text-emerald-700">PAID</strong> or{" "}
        <strong className="font-bold text-red-700">NOT PAID</strong> with the balance due.
      </p>
    </section>
  );
}
