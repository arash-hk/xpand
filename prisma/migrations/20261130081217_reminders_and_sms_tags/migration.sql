-- AlterTable
ALTER TABLE "Branch" ADD COLUMN     "reminderDays" INTEGER[] DEFAULT ARRAY[-2, 0, 3, 7]::INTEGER[];

-- AlterTable
ALTER TABLE "SmsLog" ADD COLUMN     "tag" TEXT;

-- CreateIndex
CREATE INDEX "SmsLog_invoiceId_tag_idx" ON "SmsLog"("invoiceId", "tag");
