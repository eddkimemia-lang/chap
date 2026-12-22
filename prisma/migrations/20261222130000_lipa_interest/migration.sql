-- Lipa Mdogo Mdogo: flat interest on the financed balance (existing plans default to 0%).
ALTER TABLE "public"."InstallmentPlan"
    ADD COLUMN "interestPct" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "interestCents" INTEGER NOT NULL DEFAULT 0;

-- Refresh the seeded Lipa Mdogo Mdogo FAQ entries to reflect the 10% interest policy.
-- Exact-match guards leave any FAQ entries an admin has already rewritten untouched.
UPDATE "public"."FAQ"
SET
    "question" = 'Does Lipa Mdogo Mdogo charge interest? Are there any fees?',
    "answer" = 'Lipa Mdogo Mdogo charges 10% interest on the financed balance (the balance left after your deposit), with no hidden fees. Your deposit, interest and total payable are shown clearly at checkout before you confirm the plan. Plans are available for orders from KES 1,500 up to KES 300,000.'
WHERE "question" = 'Is Lipa Mdogo Mdogo interest-free? Are there any fees?';

UPDATE "public"."FAQ"
SET "answer" = 'Lipa Mdogo Mdogo ("pay small small") is CHAP''s installment plan. Add an eligible gadget to your cart, choose Lipa Mdogo Mdogo at checkout, pick a 4, 8, 12 or 24 week plan, and pay a 30% deposit today via M-Pesa. The remaining balance attracts 10% interest and is split into weekly M-Pesa installments. We reserve your item and dispatch it as soon as the plan is fully paid — delivered across all 47 counties.'
WHERE "question" = 'What is Lipa Mdogo Mdogo and how does it work?';
