import type { SiteRole, SiteStatus } from "@/generated/prisma/client";
import { prisma } from "@/server/db/prisma";
import { getLimitsForUser } from "@/server/services/limits";

export type DashboardSite = {
  id: string;
  name: string;
  subdomain: string;
  status: SiteStatus;
  role: SiteRole;
  lastEditedAt: Date;
};

export type DashboardUsage = {
  websitesUsed: number;
  websitesLimit: number;
  storageUsedBytes: number;
  storageLimitBytes: number;
};

export type DashboardData = {
  sites: DashboardSite[];
  recentlyUpdated: DashboardSite[];
  usage: DashboardUsage;
};

export async function getDashboardUsage(
  userId: string,
): Promise<DashboardUsage> {
  const limits = await getLimitsForUser(userId);
  const ownedSites = await prisma.site.findMany({
    where: { ownerId: userId, deletedAt: null },
    select: { id: true },
  });
  const ownedSiteIds = ownedSites.map((site) => site.id);

  const storage = ownedSiteIds.length
    ? await prisma.media.aggregate({
        where: {
          siteId: { in: ownedSiteIds },
        },
        _sum: { sizeBytes: true },
      })
    : { _sum: { sizeBytes: 0 } };

  return {
    websitesUsed: ownedSites.length,
    websitesLimit: limits.websitesPerAccount,
    storageUsedBytes: storage._sum.sizeBytes ?? 0,
    storageLimitBytes: limits.storageBytesPerAccount,
  };
}

export async function listDashboardSites(
  userId: string,
): Promise<DashboardSite[]> {
  const memberships = await prisma.siteMember.findMany({
    where: {
      userId,
      site: { deletedAt: null },
    },
    include: { site: true },
    orderBy: { site: { lastEditedAt: "desc" } },
  });

  return memberships.map((membership) => ({
    id: membership.site.id,
    name: membership.site.name,
    subdomain: membership.site.subdomain,
    status: membership.site.status,
    role: membership.role,
    lastEditedAt: membership.site.lastEditedAt,
  }));
}

export function filterDashboardSites(
  sites: DashboardSite[],
  query: string,
  status: string,
): DashboardSite[] {
  const needle = query.trim().toLowerCase();

  return sites.filter((site) => {
    const matchesQuery =
      !needle ||
      site.name.toLowerCase().includes(needle) ||
      site.subdomain.toLowerCase().includes(needle);
    const matchesStatus = !status || status === "ALL" || site.status === status;
    return matchesQuery && matchesStatus;
  });
}

export async function getDashboardData(userId: string): Promise<DashboardData> {
  const [sites, usage] = await Promise.all([
    listDashboardSites(userId),
    getDashboardUsage(userId),
  ]);

  return {
    sites,
    recentlyUpdated: sites.slice(0, 5),
    usage,
  };
}
