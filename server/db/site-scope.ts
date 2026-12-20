export type SiteScopedRecord = {
  siteId: string;
};

export function requireSiteId(siteId: string | null | undefined): string {
  const value = siteId?.trim();
  if (!value) {
    throw new Error("A siteId is required for every site-scoped query.");
  }
  return value;
}

export function withSiteId<T extends Record<string, unknown>>(
  siteId: string,
  where: T = {} as T,
): T & { siteId: string } {
  return {
    ...where,
    siteId: requireSiteId(siteId),
  };
}

export function filterRowsForSite<T extends SiteScopedRecord>(
  rows: T[],
  siteId: string,
): T[] {
  const scopedSiteId = requireSiteId(siteId);
  return rows.filter((row) => row.siteId === scopedSiteId);
}

export function assertRowsBelongToSite<T extends SiteScopedRecord>(
  rows: T[],
  siteId: string,
): T[] {
  const scopedSiteId = requireSiteId(siteId);
  const leaked = rows.filter((row) => row.siteId !== scopedSiteId);
  if (leaked.length > 0) {
    throw new Error("Query helper refused to return rows from another site.");
  }
  return rows;
}
