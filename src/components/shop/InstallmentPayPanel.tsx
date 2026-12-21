"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Loader2, RefreshCw, ShieldCheck, Smartphone, TriangleAlert, XCircle } from "lucide-react";
import { checkPaymentStatusAction, initiateInstallmentPaymentAction, simulateMpesaOutcomeAction } from "@/app/actions/checkout";
import { buttonClasses } from "@/components/ui/Button";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

type NextItem = { id: string; sequence: number; label: string; amountCents: number; dueAt: string | Date };

export function InstallmentPayPanel({
  orderNumber,
  totalDueCents,
  paidCents,
  nextItem,
  initialPhone,
  mpesaSimulated,
  mpesaEnabled,
  simulatedPending,
}: {
  orderNumber: string;
  totalDueCents: number;
  paidCents: number;
  nextItem: NextItem | null;
  initialPhone: string;
  mpesaSimulated: boolean;
  mpesaEnabled: boolean;
  simulatedPending: boolean;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(initialPhone);
  const [pending, startTransition] = useTransition();
  const [simPending, startSim] = useTransition();
  const [waiting, setWaiting] = useState(!!nextItem && simulatedPending);
  const [cooldown, setCooldown] = useState(0);
  const [status, setStatus] = useState<"idle" | "sent" | "failed">("idle");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const paidAtStartRef = useRef(paidCents);
  const nextIdRef = useRef(nextItem?.id ?? null);

  // Reset the payment prompt when the server hands us the next scheduled payment.
  useEffect(() => {
    const id = nextItem?.id ?? null;
    if (id !== nextIdRef.current) {
      nextIdRef.current = id;
      setWaiting(false);
      setCooldown(0);
      setStatus("idle");
      setMessage(null);
      paidAtStartRef.current = paidCents;
    }
  }, [nextItem?.id, paidCents]);

  // Cooldown ticker
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Poll while waiting for M-Pesa confirmation (live callback or simulated approval)
  useEffect(() => {
    if (!waiting) {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      return;
    }
    let inFlight = false;
    let cancelled = false;
    const check = async () => {
      if (inFlight || cancelled) return;
      inFlight = true;
      try {
        const res = await checkPaymentStatusAction(orderNumber).catch(() => null);
        if (cancelled || !res?.ok) return;
        if (res.paid) {
          setWaiting(false);
          setMessage({ ok: true, text: "Plan fully paid! Taking you to your order confirmation…" });
          router.push(`/checkout/success/${orderNumber}`);
          router.refresh();
          return;
        }
        if (typeof res.planPaidCents === "number" && res.planPaidCents > paidAtStartRef.current) {
          setWaiting(false);
          setStatus("idle");
          setMessage(null);
          setNotice({ ok: true, text: "Payment received — your schedule below has been updated." });
          paidAtStartRef.current = res.planPaidCents;
          router.refresh();
          return;
        }
        if (res.lastAttemptStatus === "FAILED") {
          setWaiting(false);
          setStatus("failed");
          setMessage({ ok: false, text: "The M-Pesa request was not completed (cancelled, timed out or insufficient funds). You can retry this payment below." });
        }
      } finally {
        inFlight = false;
      }
    };
    check();
    pollingRef.current = setInterval(check, 4000);
    return () => {
      cancelled = true;
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [waiting, orderNumber, router]);

  // Stop waiting after 2 minutes and let the customer retry
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => {
      setWaiting(false);
      setStatus("idle");
      setMessage({
        ok: false,
        text: "We haven't received a confirmation from M-Pesa yet. If you completed the payment it will still be confirmed automatically — or send a new request.",
      });
    }, 120_000);
    return () => clearTimeout(t);
  }, [waiting]);

  if (!mpesaEnabled) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-bold">M-Pesa payments are not configured on this store yet</p>
          <p className="mt-1">Installments are collected via M-Pesa. Please contact support to complete your plan payments.</p>
        </div>
      </div>
    );
  }

  if (!nextItem) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-bold">Your Lipa Mdogo Mdogo plan is fully paid</p>
          <p className="mt-1">There is nothing left to pay on order {orderNumber}. We&apos;ll keep you updated as your order is processed.</p>
        </div>
      </div>
    );
  }

  const isDeposit = nextItem.sequence === 0;
  const overdue = new Date(nextItem.dueAt).getTime() < Date.now();
  const progressPct = totalDueCents > 0 ? Math.min(100, Math.round((paidCents / totalDueCents) * 100)) : 0;

  const send = () => {
    setMessage(null);
    setNotice(null);
    startTransition(async () => {
      const res = await initiateInstallmentPaymentAction(orderNumber, phone);
      if (!res.ok) {
        setStatus("failed");
        setWaiting(false);
        setMessage({ ok: false, text: res.message });
        return;
      }
      setWaiting(true);
      setStatus("sent");
      setCooldown(45);
      setMessage({
        ok: true,
        text: res.message || `M-Pesa request sent for ${formatKES(nextItem.amountCents)} (${nextItem.label}). Enter your M-Pesa PIN to approve.`,
      });
    });
  };

  const resolveSim = (outcome: "approve" | "decline") => {
    startSim(async () => {
      const res = await simulateMpesaOutcomeAction(orderNumber, outcome).catch(() => ({
        ok: false,
        paid: false,
        message: "Could not reach the server. Please try again.",
      }));
      if (res.ok && res.paid) {
        setWaiting(false);
        setMessage({ ok: true, text: "Plan fully paid! Taking you to your order confirmation…" });
        router.push(`/checkout/success/${orderNumber}`);
        router.refresh();
        return;
      }
      if (res.ok && outcome === "approve") {
        setWaiting(false);
        setStatus("idle");
        setMessage(null);
        setCooldown(0);
        setNotice({ ok: true, text: res.message || "Payment received — your schedule below has been updated." });
        router.refresh();
        return;
      }
      setWaiting(false);
      setStatus("failed");
      setMessage({
        ok: false,
        text:
          res.message ||
          (outcome === "decline"
            ? "Payment declined at the simulated prompt. You can retry this installment below."
            : "The simulated payment could not be completed. You can retry below."),
      });
    });
  };

  const disabled = pending || simPending || (waiting && cooldown > 0);

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white">
          <CalendarClock className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold text-ink-900">
              Pay {formatKES(nextItem.amountCents)} {isDeposit ? "deposit" : "installment"}
            </h2>
            <span className="inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700">
              Lipa Mdogo Mdogo
            </span>
            {mpesaSimulated && (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                Demo simulator
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-ink-500">
            {isDeposit
              ? "Pay your deposit today to lock in your order. The balance is split into easy weekly M-Pesa installments."
              : `${nextItem.label} · due ${formatDate(nextItem.dueAt)}${overdue ? " (overdue)" : ""}. Pay via M-Pesa STK Push below.`}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-semibold text-ink-600">
            Paid <strong className="text-ink-900">{formatKES(paidCents)}</strong> of {formatKES(totalDueCents)}
          </span>
          <span className="font-bold text-brand-700">{progressPct}%</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-100">
          <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {notice && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status" aria-live="polite">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <p className="font-semibold">{notice.text}</p>
        </div>
      )}

      <div className="mt-5">
        <label htmlFor="installment-phone" className="label">
          M-Pesa phone number
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            id="installment-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0712 345 678"
            disabled={pending || simPending || waiting}
            className="input sm:flex-1"
          />
          <button type="button" onClick={send} disabled={disabled} className={buttonClasses("primary", "md", "sm:min-w-[220px]")}>
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Sending request…
              </>
            ) : waiting && cooldown > 0 ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Resend in {cooldown}s
              </>
            ) : waiting ? (
              <>
                <RefreshCw className="h-4 w-4" /> Resend M-Pesa request
              </>
            ) : (
              <>
                <Smartphone className="h-4 w-4" /> Pay {formatKES(nextItem.amountCents)} now
              </>
            )}
          </button>
        </div>
        <p className="mt-1.5 text-xs text-ink-400">Use a Safaricom number registered for M-Pesa (07XX or 01XX).</p>
      </div>

      {message && (
        <div
          className={cn("mt-4 flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm", message.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800")}
          role="status"
          aria-live="polite"
        >
          {message.ok ? <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin" /> : <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />}
          <div>
            <p className="font-semibold">{message.text}</p>
            {waiting && (
              <p className="mt-1 text-xs opacity-80">
                {mpesaSimulated
                  ? "Waiting for you to approve or decline the demo prompt below."
                  : "Waiting for M-Pesa confirmation… This page updates automatically once you enter your PIN."}
              </p>
            )}
          </div>
        </div>
      )}

      {mpesaSimulated && waiting && (
        <div className="mt-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-4" role="group" aria-label="Simulated M-Pesa prompt">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
              <Smartphone className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Simulated M-Pesa prompt</p>
              <p className="mt-0.5 text-sm font-extrabold text-ink-900">
                CHAP Super Deals requests {formatKES(nextItem.amountCents)} ({nextItem.label}) from {phone || "your phone"}. Enter M-Pesa PIN to approve.
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-500">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                Local demo only — no Safaricom request is sent and no money moves. The result still runs through the real callback verification.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => resolveSim("approve")} disabled={simPending} className={buttonClasses("primary", "sm")}>
                  {simPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Approve payment
                </button>
                <button type="button" onClick={() => resolveSim("decline")} disabled={simPending} className={buttonClasses("outline", "sm")}>
                  <XCircle className="h-4 w-4" /> Decline
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ol className="mt-5 grid gap-2 text-xs text-ink-500 sm:grid-cols-3">
        <li className="rounded-xl bg-ink-50 px-3 py-2.5">
          <span className="font-bold text-ink-800">1. Send request</span>
          <br />
          Tap Pay now with your M-Pesa number.
        </li>
        <li className="rounded-xl bg-ink-50 px-3 py-2.5">
          <span className="font-bold text-ink-800">2. Enter your PIN</span>
          <br />
          {mpesaSimulated ? "Approve the demo prompt shown above." : "Approve the M-Pesa prompt on your phone."}
        </li>
        <li className="rounded-xl bg-ink-50 px-3 py-2.5">
          <span className="font-bold text-ink-800">3. We reserve, then deliver</span>
          <br />
          Items ship as soon as the plan is fully paid.
        </li>
      </ol>
    </div>
  );
}
