CREATE TABLE "blocklist_entries" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "blocklist_entries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "blocklist_entries_kind_value_key" ON "blocklist_entries"("kind", "value");
CREATE INDEX "blocklist_entries_kind_idx" ON "blocklist_entries"("kind");

CREATE TABLE "backup_runs" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "objectKey" TEXT,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "backup_runs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "backup_runs_kind_createdAt_idx" ON "backup_runs"("kind", "createdAt");
