-- AlterTable
ALTER TABLE "posts" ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "posts" ADD COLUMN "scheduledAt" TIMESTAMP(3);
