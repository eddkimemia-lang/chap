/*
  Warnings:

  - You are about to drop the column `paymentId` on the `InstallmentPayment` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."InstallmentPayment" DROP CONSTRAINT "InstallmentPayment_paymentId_fkey";

-- DropIndex
DROP INDEX "public"."InstallmentPayment_paymentId_key";

-- AlterTable
ALTER TABLE "public"."InstallmentPayment" DROP COLUMN "paymentId";

-- AlterTable
ALTER TABLE "public"."Payment" ADD COLUMN     "installmentPaymentId" TEXT;

-- CreateIndex
CREATE INDEX "Payment_installmentPaymentId_idx" ON "public"."Payment"("installmentPaymentId");

-- AddForeignKey
ALTER TABLE "public"."Payment" ADD CONSTRAINT "Payment_installmentPaymentId_fkey" FOREIGN KEY ("installmentPaymentId") REFERENCES "public"."InstallmentPayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
