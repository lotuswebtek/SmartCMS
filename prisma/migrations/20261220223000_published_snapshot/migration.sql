-- AlterTable
ALTER TABLE "sites" ADD COLUMN "publishedAt" TIMESTAMP(3);
ALTER TABLE "sites" ADD COLUMN "publishedSnapshot" JSONB;
