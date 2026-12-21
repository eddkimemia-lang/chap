-- CreateEnum
CREATE TYPE "public"."InstallmentPlanStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "public"."InstallmentPaymentStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');

-- AlterEnum
ALTER TYPE "public"."PaymentProvider" ADD VALUE 'INSTALLMENT';

-- AlterEnum
ALTER TYPE "public"."PaymentStatus" ADD VALUE 'PARTIALLY_PAID';

-- AlterTable
ALTER TABLE "public"."Order" ADD COLUMN     "stockReserved" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "public"."InstallmentPlan" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "userId" TEXT,
    "termWeeks" INTEGER NOT NULL,
    "depositPct" INTEGER NOT NULL DEFAULT 30,
    "depositCents" INTEGER NOT NULL,
    "financedCents" INTEGER NOT NULL,
    "installmentCount" INTEGER NOT NULL,
    "installmentCents" INTEGER NOT NULL,
    "paidCents" INTEGER NOT NULL DEFAULT 0,
    "status" "public"."InstallmentPlanStatus" NOT NULL DEFAULT 'ACTIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstallmentPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."InstallmentPayment" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "status" "public"."InstallmentPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "reference" TEXT,
    "paymentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InstallmentPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InstallmentPlan_orderId_key" ON "public"."InstallmentPlan"("orderId");

-- CreateIndex
CREATE INDEX "InstallmentPlan_userId_idx" ON "public"."InstallmentPlan"("userId");

-- CreateIndex
CREATE INDEX "InstallmentPlan_status_idx" ON "public"."InstallmentPlan"("status");

-- CreateIndex
CREATE UNIQUE INDEX "InstallmentPayment_paymentId_key" ON "public"."InstallmentPayment"("paymentId");

-- CreateIndex
CREATE INDEX "InstallmentPayment_orderId_idx" ON "public"."InstallmentPayment"("orderId");

-- CreateIndex
CREATE INDEX "InstallmentPayment_status_idx" ON "public"."InstallmentPayment"("status");

-- CreateIndex
CREATE UNIQUE INDEX "InstallmentPayment_planId_sequence_key" ON "public"."InstallmentPayment"("planId", "sequence");

-- AddForeignKey
ALTER TABLE "public"."InstallmentPlan" ADD CONSTRAINT "InstallmentPlan_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "public"."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InstallmentPlan" ADD CONSTRAINT "InstallmentPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InstallmentPayment" ADD CONSTRAINT "InstallmentPayment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "public"."InstallmentPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InstallmentPayment" ADD CONSTRAINT "InstallmentPayment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "public"."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InstallmentPayment" ADD CONSTRAINT "InstallmentPayment_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "public"."Payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
