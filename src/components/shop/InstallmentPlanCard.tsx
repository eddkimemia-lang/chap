import Link from "next/link";
import { CalendarClock, CheckCircle2, CircleDollarSign, Clock, TriangleAlert } from "lucide-react";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { lipaPlanTotals, type LipaPlanView } from "@/modules/installments/plans";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/**
 * Customer-facing Lipa Mdogo Mdogo plan card: progress, next payment and the
 * full deposit + weekly schedule. Used on track, account order, success and
 * the payment page sidebar.
 */
export function InstallmentPlanCard({
  plan,
  orderNumber,
  payHref,
  title = "Lipa Mdogo Mdogo plan",
  className,
}: {
  plan: LipaPlanView;
  orderNumber?: string;
  payHref?: string | null;
  title?: string;
  className?: string;
}) {
  const totals = lipaPlanTotals(plan);
  const next = totals.nextDue;
  const active = plan.status === "ACTIVE";
  const statusTone = plan.status === "COMPLETED" ? "success" : plan.status === "CANCELLED" ? "neutral" : "brand";
  const nextIsDeposit = next?.sequence === 0;
  const interestCents = plan.interestCents ?? 0;
  const interestPct = plan.interestPct ?? 0;

  return (
    <section className={cn("rounded-2xl border border-ink-100 bg-white p-5 shadow-card", className)} aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
            <CalendarClock className="h-4 w-4 text-brand-600" /> {title}
          </h3>
          <p className="mt-0.5 text-xs text-ink-500">
            {plan.termWeeks} weekly installments · {formatKES(plan.depositCents)} deposit paid today
            {interestCents > 0 ? ` · includes ${formatKES(interestCents)} interest (${interestPct}% on financed balance)` : ""}
            {orderNumber ? ` · order ${orderNumber}` : ""}
          </p>
        </div>
        <Badge tone={statusTone}>
          {plan.status === "COMPLETED" ? "Fully paid" : plan.status === "CANCELLED" ? "Plan cancelled" : `${totals.paidCount} of ${totals.totalPayments} paid`}
        </Badge>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-semibold text-ink-600">
            Paid <strong className="text-ink-900">{formatKES(plan.paidCents)}</strong> of {formatKES(totals.totalDueCents)}
          </span>
          <span className="font-bold text-brand-700">{totals.progressPct}%</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-100">
          <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${totals.progressPct}%` }} />
        </div>
      </div>

      {active && next && (
        <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/60 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand-700">
                {totals.overdue.length > 0 ? <TriangleAlert className="h-3.5 w-3.5 text-amber-600" /> : <Clock className="h-3.5 w-3.5" />}
                {totals.overdue.length > 0 ? "Payment overdue" : nextIsDeposit ? "Deposit due today" : "Next payment"}
              </p>
              <p className="mt-0.5 text-lg font-black tracking-tight text-ink-900">
                {formatKES(next.amountCents)} <span className="text-xs font-semibold text-ink-500">· {next.label}</span>
              </p>
              <p className="mt-0.5 text-xs text-ink-500">
                Due {formatDate(next.dueAt)}
                {totals.overdue.length > 1 ? ` · ${totals.overdue.length} payments overdue (${formatKES(totals.overdueCents)})` : ""}
                {" "}· {formatKES(totals.remainingCents)} remaining
              </p>
            </div>
            {payHref && (
              <Link href={payHref} className={buttonClasses("primary", "md", "shrink-0")}>
                <CircleDollarSign className="h-4 w-4" /> {nextIsDeposit ? "Pay deposit" : "Pay installment"}
              </Link>
            )}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-500">
            Pay via M-Pesa STK Push. Your items stay reserved and are dispatched as soon as the plan is fully paid.
          </p>
        </div>
      )}

      {plan.status === "COMPLETED" && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Plan fully paid — your order is now being processed for delivery.
        </p>
      )}

      <ol className="mt-4 divide-y divide-ink-100 text-sm">
        {plan.installments.map((inst) => {
          const overdue = inst.status === "PENDING" && new Date(inst.dueAt).getTime() < Date.now();
          const isNext = active && next?.id === inst.id;
          return (
            <li key={inst.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <span
                  className={cn(
                    "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-extrabold",
                    inst.status === "PAID"
                      ? "bg-emerald-500 text-white"
                      : inst.status === "CANCELLED"
                        ? "bg-ink-100 text-ink-400"
                        : overdue
                          ? "bg-red-100 text-red-700"
                          : isNext
                            ? "bg-brand-600 text-white"
                            : "bg-ink-100 text-ink-500",
                  )}
                >
                  {inst.status === "PAID" ? <CheckCircle2 className="h-3.5 w-3.5" /> : inst.sequence === 0 ? "D" : inst.sequence}
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-xs font-bold", inst.status === "CANCELLED" ? "text-ink-400 line-through" : "text-ink-800")}>
                    {inst.label}
                  </span>
                  <span className="block text-[11px] text-ink-400">
                    {inst.status === "PAID"
                      ? `Paid ${formatDate(inst.paidAt ?? inst.dueAt, true)}${inst.reference ? ` · Ref ${inst.reference}` : ""}`
                      : inst.status === "CANCELLED"
                        ? "Cancelled"
                        : overdue
                          ? `Was due ${formatDate(inst.dueAt)} · overdue`
                          : isNext && inst.sequence === 0
                            ? "Due now"
                            : `Due ${formatDate(inst.dueAt)}`}
                  </span>
                </span>
              </div>
              <span className={cn("shrink-0 text-xs font-extrabold", inst.status === "PAID" ? "text-emerald-700" : inst.status === "CANCELLED" ? "text-ink-400" : "text-ink-900")}>
                {formatKES(inst.amountCents)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
