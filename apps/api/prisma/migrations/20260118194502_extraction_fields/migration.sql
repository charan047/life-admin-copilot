/*
  Warnings:

  - The `status` column on the `Document` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('uploaded', 'processing', 'processed', 'needs_confirmation', 'failed');

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "currency" TEXT DEFAULT 'USD',
ADD COLUMN     "merchant" TEXT,
ADD COLUMN     "needsConfirm" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "processedAt" TIMESTAMP(3),
ADD COLUMN     "purchaseDate" TIMESTAMP(3),
ADD COLUMN     "returnBy" TIMESTAMP(3),
ADD COLUMN     "returnConfidence" DOUBLE PRECISION,
ADD COLUMN     "returnSource" TEXT,
ADD COLUMN     "totalAmountCents" INTEGER,
DROP COLUMN "status",
ADD COLUMN     "status" "DocumentStatus" NOT NULL DEFAULT 'uploaded';
