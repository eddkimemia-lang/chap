import { roundToShilling } from "@/lib/money";

/**
 * Lipa Mdogo Mdogo ("pay small small") — pure plan maths shared by the checkout
 * preview (client) and order creation (server) so both always agree.
 *
 * Policy: a deposit (percentage of the order total, rounded to whole shillings)
 * is paid today, and the balance is split into equal weekly installments
 * (rounded up to whole shillings, with the final week adjusted to make the
 * installments add up exactly to the financed balance).
 */

export const LIPA_TERM_WEEKS = [4, 8, 12, 24] as const;
export type LipaTermWeeks = (typeof LIPA_TERM_WEEKS)[number];

export const LIPA_DEFAULT_TERM_WEEKS: LipaTermWeeks = 8;
/** Smallest order value that can be put on a plan (KES 1,500). */
export const LIPA_MIN_ORDER_CENTS = 150_000;
export const LIPA_MAX_TERM_WEEKS = 24;
export const LIPA_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function isLipaTermWeeks(value: unknown): value is LipaTermWeeks {
  return typeof value === "number" && (LIPA_TERM_WEEKS as readonly number[]).includes(value);
}

export function clampDepositPct(pct: number): number {
  if (!Number.isFinite(pct)) return 30;
  return Math.min(90, Math.max(10, Math.round(pct)));
}

export type LipaQuote = {
  weeks: number;
  depositPct: number;
  depositCents: number;
  financedCents: number;
  /** Regular weekly installment (the final week may be slightly smaller). */
  installmentCents: number;
  finalInstallmentCents: number;
  /** Week 1..N amounts; always sums to financedCents. */
  installments: number[];
  totalCents: number;
};

export function quoteLipaPlan(totalCents: number, weeks: number, depositPct: number): LipaQuote {
  const safeTotal = Math.max(0, Math.round(totalCents));
  const pct = clampDepositPct(depositPct);
  const n = Math.max(1, Math.min(LIPA_MAX_TERM_WEEKS, Math.round(weeks) || 1));
  const depositCents = Math.min(safeTotal, roundToShilling((safeTotal * pct) / 100));
  const financedCents = Math.max(0, safeTotal - depositCents);
  // Round each week up to a whole shilling so M-Pesa STK requests are never short.
  const regular = financedCents > 0 ? Math.ceil(financedCents / n / 100) * 100 : 0;
  const installments: number[] = [];
  let remaining = financedCents;
  for (let i = 0; i < n; i++) {
    const amount = i === n - 1 ? remaining : Math.min(regular, remaining);
    installments.push(amount);
    remaining -= amount;
  }
  return {
    weeks: n,
    depositPct: pct,
    depositCents,
    financedCents,
    installmentCents: Math.min(regular, financedCents),
    finalInstallmentCents: installments[n - 1] ?? 0,
    installments,
    totalCents: safeTotal,
  };
}

export type LipaScheduleRow = {
  sequence: number;
  label: string;
  amountCents: number;
  dueAt: Date;
};

/** Build the deposit + weekly schedule for a plan starting at `startedAt`. */
export function buildLipaSchedule(quote: LipaQuote, startedAt: Date = new Date()): LipaScheduleRow[] {
  const rows: LipaScheduleRow[] = [
    { sequence: 0, label: "Deposit (pay today)", amountCents: quote.depositCents, dueAt: startedAt },
  ];
  quote.installments.forEach((amountCents, i) => {
    rows.push({
      sequence: i + 1,
      label: `Week ${i + 1} of ${quote.weeks}`,
      amountCents,
      dueAt: new Date(startedAt.getTime() + (i + 1) * LIPA_WEEK_MS),
    });
  });
  return rows;
}

/** Serialisable plan view used by customer-facing plan cards. */
export type LipaPlanView = {
  status: "ACTIVE" | "COMPLETED" | "CANCELLED";
  termWeeks: number;
  depositCents: number;
  financedCents: number;
  installmentCount: number;
  installmentCents: number;
  paidCents: number;
  startedAt: string | Date;
  completedAt?: string | Date | null;
  installments: {
    id: string;
    sequence: number;
    label: string;
    amountCents: number;
    dueAt: string | Date;
    status: "PENDING" | "PAID" | "CANCELLED";
    paidAt?: string | Date | null;
    reference?: string | null;
  }[];
};

export function lipaPlanTotals(plan: LipaPlanView, now: Date = new Date()) {
  const totalDueCents = plan.depositCents + plan.financedCents;
  const paidCount = plan.installments.filter((i) => i.status === "PAID").length;
  const nextDue = plan.installments.find((i) => i.status === "PENDING") ?? null;
  const overdue = plan.installments.filter((i) => i.status === "PENDING" && new Date(i.dueAt).getTime() < now.getTime());
  const overdueCents = overdue.reduce((s, i) => s + i.amountCents, 0);
  return {
    totalDueCents,
    remainingCents: Math.max(0, totalDueCents - plan.paidCents),
    paidCount,
    totalPayments: plan.installments.length,
    nextDue,
    overdue,
    overdueCents,
    progressPct: totalDueCents > 0 ? Math.min(100, Math.round((plan.paidCents / totalDueCents) * 100)) : 0,
  };
}
