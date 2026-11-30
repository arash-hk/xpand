-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "rejectReason" TEXT,
ADD COLUMN     "reminderSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Branch" ADD COLUMN     "cancelHours" INTEGER NOT NULL DEFAULT 24,
ADD COLUMN     "closeHour" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "openHour" INTEGER NOT NULL DEFAULT 8;

-- AlterTable
ALTER TABLE "Space" ADD COLUMN     "photoKey" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "approvalPending" BOOLEAN NOT NULL DEFAULT false;
