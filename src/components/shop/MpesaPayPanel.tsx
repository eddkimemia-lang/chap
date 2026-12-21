"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, RefreshCw, ShieldCheck, Smartphone, TriangleAlert, XCircle } from "lucide-react";
import { checkPaymentStatusAction, initiateMpesaAction, simulateMpesaOutcomeAction } from "@/app/actions/checkout";
import { buttonClasses } from "@/components/ui/Button";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";

export function MpesaPayPanel({
  orderNumber,
  totalCents,
  initialPhone,
  initialPaymentStatus,
  mpesaEnabled,
  mpesaSimulated = false,
  simulatedPending = false,
}: {
  orderNumber: string;
  totalCents: number;
  initialPhone: string;
  initialPaymentStatus: string;
  mpesaEnabled: boolean;
  /** Local demo mode: no real Safaricom calls, the customer approves/declines a simulated prompt. */
  mpesaSimulated?: boolean;
  /** A simulated STK request is already waiting when the page loads. */
  simulatedPending?: boolean;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(initialPhone);
  const [pending, startTransition] = useTransition();
  const [simPending, startSim] = useTransition();
  const [waiting, setWaiting] = useState(initialPaymentStatus === "INITIATED" || simulatedPending);
  const [cooldown, setCooldown] = useState(0);
  const [status, setStatus] = useState<"idle" | "sent" | "paid" | "failed">(
    initialPaymentStatus === "PAID" ? "paid" : initialPaymentStatus === "FAILED" ? "failed" : "idle",
  );
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(() => {
    if (initialPaymentStatus === "PAID") return null;
    if (initialPaymentStatus === "INITIATED" || simulatedPending) {
      return {
        ok: true,
        text: mpesaSimulated
          ? "A simulated M-Pesa request is waiting — approve or decline the demo prompt below."
          : "An M-Pesa payment request was sent to your phone. Enter your M-Pesa PIN to complete the payment.",
      };
    }
    if (initialPaymentStatus === "FAILED") {
      return { ok: false, text: "Your previous M-Pesa attempt was not completed. You can try again below." };
    }
    return null;
  });
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cooldown ticker
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Poll payment status while waiting for the customer to enter their PIN (or approve a simulated prompt)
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
          setStatus("paid");
          setMessage({ ok: true, text: "Payment received! Taking you to your order confirmation…" });
          router.push(`/checkout/success/${orderNumber}`);
          router.refresh();
        } else if (res.paymentStatus === "FAILED" || res.paymentStatus === "CANCELLED") {
          setWaiting(false);
          setStatus("failed");
          setMessage({
            ok: false,
            text: "The M-Pesa request was not completed (cancelled, timed out or insufficient funds). You can send a new request below.",
          });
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

  // Stop polling after 2 minutes and let the customer retry
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => {
      setWaiting(false);
      setStatus((s) => (s === "paid" ? s : "idle"));
      setMessage({
        ok: false,
        text: "We haven't received a confirmation from M-Pesa yet. If you completed the payment, it will still be confirmed automatically — or send a new request.",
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
          <p className="mt-1">
            Your order is reserved. Please use the bank transfer / manual payment option below — our finance team will confirm your payment once received.
          </p>
        </div>
      </div>
    );
  }

  const send = () => {
    setMessage(null);
    startTransition(async () => {
      const res = await initiateMpesaAction(orderNumber, phone);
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
        text:
          res.message ||
          `An M-Pesa payment request for ${formatKES(totalCents)} was sent to your phone. Enter your M-Pesa PIN to complete the payment.`,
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
        setStatus("paid");
        setMessage({ ok: true, text: "Payment received! Taking you to your order confirmation…" });
        router.push(`/checkout/success/${orderNumber}`);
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
            ? "Payment declined at the simulated prompt. You can send a new request below."
            : "The simulated payment could not be completed. You can send a new request below."),
      });
    });
  };

  const disabled = pending || simPending || (waiting && cooldown > 0) || status === "paid";

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-500 text-white">
          <Smartphone className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold text-ink-900">Pay {formatKES(totalCents)} with M-Pesa</h2>
            {mpesaSimulated && (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                Demo simulator
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-ink-500">
            {mpesaSimulated
              ? "M-Pesa is running in local demo mode. Tap send and you'll approve or decline a simulated Safaricom prompt below — no real money moves."
              : "We'll send an STK Push prompt to your Safaricom number. Enter your M-Pesa PIN on your phone to approve the payment."}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="mpesa-phone" className="label">
          M-Pesa phone number
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            id="mpesa-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0712 345 678"
            disabled={pending || simPending || waiting}
            className="input sm:flex-1"
          />
          <button type="button" onClick={send} disabled={disabled} className={buttonClasses("primary", "md", "sm:min-w-[210px]")}>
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
                <RefreshCw className="h-4 w-4" /> Resend STK Push
              </>
            ) : (
              <>
                <Smartphone className="h-4 w-4" /> Send payment request
              </>
            )}
          </button>
        </div>
        <p className="mt-1.5 text-xs text-ink-400">Use a Safaricom number registered for M-Pesa (07XX or 01XX).</p>
      </div>

      {message && (
        <div
          className={cn(
            "mt-4 flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm",
            message.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800",
          )}
          role="status"
          aria-live="polite"
        >
          {status === "paid" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          ) : message.ok ? (
            <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin" />
          ) : (
            <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
          )}
          <div>
            <p className="font-semibold">{message.text}</p>
            {waiting && (
              <p className="mt-1 text-xs opacity-80">
                {mpesaSimulated
                  ? "Waiting for you to approve or decline the demo prompt below."
                  : "Waiting for M-Pesa confirmation… This page updates automatically. Do not close it until you see the confirmation."}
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
                CHAP Super Deals requests {formatKES(totalCents)} from {phone || "your phone"}. Enter M-Pesa PIN to approve.
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-500">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                Local demo only — no Safaricom request is sent and no money moves. The result still runs through the real callback verification.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => resolveSim("approve")}
                  disabled={simPending}
                  className={buttonClasses("primary", "sm")}
                >
                  {simPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Approve payment
                </button>
                <button
                  type="button"
                  onClick={() => resolveSim("decline")}
                  disabled={simPending}
                  className={buttonClasses("outline", "sm")}
                >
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
          Tap the button above with your number.
        </li>
        <li className="rounded-xl bg-ink-50 px-3 py-2.5">
          <span className="font-bold text-ink-800">2. Enter your PIN</span>
          <br />
          {mpesaSimulated ? "Approve the demo prompt shown above." : "Check the prompt on your phone and approve."}
        </li>
        <li className="rounded-xl bg-ink-50 px-3 py-2.5">
          <span className="font-bold text-ink-800">3. Automatic confirmation</span>
          <br />
          {mpesaSimulated ? "The simulated callback marks your order paid." : "We confirm instantly via Safaricom Daraja."}
        </li>
      </ol>
    </div>
  );
}
