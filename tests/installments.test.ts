import { describe, expect, it } from "vitest";
import {
  buildLipaSchedule,
  clampDepositPct,
  clampInterestPct,
  isLipaTermWeeks,
  lipaPlanTotals,
  quoteLipaPlan,
  type LipaPlanView,
} from "@/modules/installments/plans";
import { isLipaEligibleCategory } from "@/modules/installments/eligibility";

describe("quoteLipaPlan", () => {
  it("splits into a 30% deposit plus weekly installments with 10% interest on the financed balance", () => {
    const q = quoteLipaPlan(2_899_900, 8, 30); // KES 28,999
    expect(q.depositPct).toBe(30);
    expect(q.interestPct).toBe(10);
    expect(q.orderTotalCents).toBe(2_899_900);
    expect(q.depositCents).toBe(870_000);
    expect(q.principalCents).toBe(2_029_900);
    expect(q.interestCents).toBe(203_000);
    expect(q.financedCents).toBe(2_232_900);
    expect(q.installmentCents).toBe(279_200);
    expect(q.installments).toHaveLength(8);
    expect(q.finalInstallmentCents).toBe(278_500);
    expect(q.installments.reduce((s, n) => s + n, 0)).toBe(q.financedCents);
    expect(q.totalCents).toBe(3_102_900);
    expect(q.depositCents + q.installments.reduce((s, n) => s + n, 0)).toBe(q.totalCents);
    expect(q.totalCents).toBe(q.orderTotalCents + q.interestCents);
  });

  it("charges 10% only on the balance after the deposit", () => {
    const q = quoteLipaPlan(3_499_00, 4, 30, 10); // KES 3,499
    expect(q.depositCents).toBe(105_000);
    expect(q.principalCents).toBe(244_900);
    expect(q.interestCents).toBe(24_500);
    expect(q.financedCents).toBe(269_400);
    expect(q.installments).toEqual([67_400, 67_400, 67_400, 67_200]);
    expect(q.totalCents).toBe(374_400);
  });

  it("preserves the old maths when the interest rate is 0%", () => {
    const q = quoteLipaPlan(2_899_900, 8, 30, 0);
    expect(q.depositCents).toBe(870_000);
    expect(q.interestCents).toBe(0);
    expect(q.financedCents).toBe(2_029_900);
    expect(q.installmentCents).toBe(253_800);
    expect(q.finalInstallmentCents).toBe(253_300);
    expect(q.totalCents).toBe(2_899_900);

    const fourWeek = quoteLipaPlan(3_499_00, 4, 30, 0);
    expect(fourWeek.installments).toEqual([61_300, 61_300, 61_300, 61_000]);
  });

  it("works across every supported term", () => {
    for (const weeks of [4, 8, 12, 24]) {
      const q = quoteLipaPlan(7_699_900, weeks, 30, 10);
      expect(q.installments).toHaveLength(weeks);
      expect(q.installments.reduce((s, n) => s + n, 0)).toBe(q.financedCents);
      expect(q.depositCents + q.financedCents).toBe(q.totalCents);
      expect(q.depositCents).toBe(2_310_000);
      expect(q.interestCents).toBe(539_000);
      expect(q.totalCents).toBe(8_238_900);
    }
  });

  it("clamps deposit and interest percentages to safe limits", () => {
    expect(clampDepositPct(5)).toBe(10);
    expect(clampDepositPct(250)).toBe(90);
    expect(clampDepositPct(Number.NaN)).toBe(30);
    expect(clampInterestPct(-5)).toBe(0);
    expect(clampInterestPct(250)).toBe(100);
    expect(clampInterestPct(Number.NaN)).toBe(10);
    expect(clampInterestPct(12.6)).toBe(13);
    const q = quoteLipaPlan(1_000_000, 99, 95, 150);
    expect(q.weeks).toBe(24);
    expect(q.depositPct).toBe(90);
    expect(q.interestPct).toBe(100);
    expect(q.depositCents).toBe(900_000);
    expect(q.principalCents).toBe(100_000);
    expect(q.interestCents).toBe(100_000);
    expect(q.financedCents).toBe(200_000);
    expect(q.totalCents).toBe(1_100_000);
  });

  it("handles zero and tiny totals without negative amounts", () => {
    const q = quoteLipaPlan(0, 8, 30);
    expect(q.depositCents).toBe(0);
    expect(q.financedCents).toBe(0);
    expect(q.installments.every((n) => n === 0)).toBe(true);
    const small = quoteLipaPlan(50, 4, 30, 10);
    expect(small.installments.reduce((s, n) => s + n, 0)).toBe(small.financedCents);
    expect(small.totalCents).toBe(small.depositCents + small.financedCents);
  });
});

describe("Lipa Mdogo Mdogo eligibility", () => {
  it("allows electronics categories and their sub-categories only", () => {
    for (const slug of ["phones-tablets", "laptops-computers", "electronics", "home-appliances", "smart-home-security", "gaming-entertainment"]) {
      expect(isLipaEligibleCategory({ slug })).toBe(true);
    }
    expect(isLipaEligibleCategory({ slug: "smartphones", parent: { slug: "phones-tablets" } })).toBe(true);
    expect(isLipaEligibleCategory({ slug: "tvs", parent: { slug: "electronics" } })).toBe(true);
    for (const slug of ["sneakers-footwear", "fashion-accessories", "beauty-care", "sports-outdoor", "kitchen-dining", "office-productivity"]) {
      expect(isLipaEligibleCategory({ slug })).toBe(false);
      expect(isLipaEligibleCategory({ slug: "child", parent: { slug } })).toBe(false);
    }
    expect(isLipaEligibleCategory(null)).toBe(false);
    expect(isLipaEligibleCategory({ slug: "" })).toBe(false);
  });
});

describe("buildLipaSchedule", () => {
  it("creates a deposit today and weekly installments afterwards", () => {
    const start = new Date("2026-01-01T09:00:00Z");
    const q = quoteLipaPlan(2_899_900, 4, 30, 10);
    const rows = buildLipaSchedule(q, start);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatchObject({ sequence: 0, amountCents: q.depositCents, dueAt: start });
    expect(rows[1].label).toBe("Week 1 of 4");
    expect(rows[4].dueAt.getTime() - start.getTime()).toBe(4 * 7 * 24 * 60 * 60 * 1000);
    expect(rows.reduce((s, r) => s + r.amountCents, 0)).toBe(q.totalCents);
  });

  it("validates supported term values", () => {
    expect(isLipaTermWeeks(4)).toBe(true);
    expect(isLipaTermWeeks(8)).toBe(true);
    expect(isLipaTermWeeks(12)).toBe(true);
    expect(isLipaTermWeeks(24)).toBe(true);
    expect(isLipaTermWeeks(6)).toBe(false);
    expect(isLipaTermWeeks("8")).toBe(false);
  });
});

describe("lipaPlanTotals", () => {
  const start = new Date("2026-01-01T00:00:00Z");
  const basePlan = (): LipaPlanView => ({
    status: "ACTIVE",
    termWeeks: 4,
    depositCents: 300_000,
    financedCents: 700_000,
    interestPct: 10,
    interestCents: 63_636,
    installmentCount: 4,
    installmentCents: 175_000,
    paidCents: 0,
    startedAt: start,
    installments: [
      { id: "0", sequence: 0, label: "Deposit", amountCents: 300_000, dueAt: start, status: "PENDING" },
      { id: "1", sequence: 1, label: "Week 1", amountCents: 175_000, dueAt: new Date("2026-01-08T00:00:00Z"), status: "PENDING" },
      { id: "2", sequence: 2, label: "Week 2", amountCents: 175_000, dueAt: new Date("2026-01-15T00:00:00Z"), status: "PENDING" },
      { id: "3", sequence: 3, label: "Week 3", amountCents: 175_000, dueAt: new Date("2026-01-22T00:00:00Z"), status: "PENDING" },
      { id: "4", sequence: 4, label: "Week 4", amountCents: 175_000, dueAt: new Date("2026-01-29T00:00:00Z"), status: "PENDING" },
    ],
  });

  it("reports progress, next payment and overdue installments", () => {
    const plan = basePlan();
    plan.paidCents = 300_000;
    plan.installments[0].status = "PAID";
    const totals = lipaPlanTotals(plan, new Date("2026-01-20T00:00:00Z"));
    expect(totals.totalDueCents).toBe(1_000_000);
    expect(totals.interestCents).toBe(63_636);
    expect(totals.remainingCents).toBe(700_000);
    expect(totals.paidCount).toBe(1);
    expect(totals.progressPct).toBe(30);
    expect(totals.nextDue?.sequence).toBe(1);
    expect(totals.overdue.map((i) => i.id)).toEqual(["1", "2"]);
    expect(totals.overdueCents).toBe(350_000);
  });

  it("handles completed plans", () => {
    const plan = basePlan();
    plan.status = "COMPLETED";
    plan.paidCents = 1_000_000;
    for (const i of plan.installments) i.status = "PAID";
    const totals = lipaPlanTotals(plan);
    expect(totals.remainingCents).toBe(0);
    expect(totals.progressPct).toBe(100);
    expect(totals.nextDue).toBeNull();
    expect(totals.overdue).toEqual([]);
  });
});
