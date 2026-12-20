import { prisma } from "@/server/db/prisma";

/**
 * Sets the PostgreSQL session setting used by row-level security policies.
 * Call this at the start of a request or transaction after the caller’s
 * allowed site IDs are known.
 *
 * Example:
 *   await setCurrentSiteIds(["site_a", "site_b"]);
 */
export async function setCurrentSiteIds(siteIds: string[]): Promise<void> {
  const value = siteIds
    .map((id) => id.trim())
    .filter(Boolean)
    .join(",");
  await prisma.$executeRaw`SELECT set_config('app.current_site_ids', ${value}, true)`;
}
