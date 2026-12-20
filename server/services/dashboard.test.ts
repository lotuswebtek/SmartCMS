import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/prisma";
import {
  filterDashboardSites,
  getDashboardData,
  listDashboardSites,
} from "./dashboard";

const suffix = Date.now().toString();

describe("dashboard data", () => {
  let ownerId = "";
  let collaboratorId = "";
  let ownedSiteId = "";
  let sharedSiteId = "";
  let hiddenSiteId = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        clerkUserId: `user_dash_owner_${suffix}`,
        email: `dash-owner-${suffix}@example.com`,
        displayName: "Dash Owner",
      },
    });
    const collaborator = await prisma.user.create({
      data: {
        clerkUserId: `user_dash_collab_${suffix}`,
        email: `dash-collab-${suffix}@example.com`,
        displayName: "Dash Collaborator",
      },
    });
    ownerId = owner.id;
    collaboratorId = collaborator.id;

    const owned = await prisma.site.create({
      data: {
        ownerId,
        name: `Owned ${suffix}`,
        subdomain: `owned-${suffix}`,
        members: { create: { userId: ownerId, role: "OWNER" } },
      },
    });
    const shared = await prisma.site.create({
      data: {
        ownerId,
        name: `Shared ${suffix}`,
        subdomain: `shared-${suffix}`,
        members: {
          create: [
            { userId: ownerId, role: "OWNER" },
            { userId: collaboratorId, role: "EDITOR" },
          ],
        },
      },
    });
    const hidden = await prisma.site.create({
      data: {
        ownerId: collaboratorId,
        name: `Hidden ${suffix}`,
        subdomain: `hidden-${suffix}`,
        members: { create: { userId: collaboratorId, role: "OWNER" } },
      },
    });
    ownedSiteId = owned.id;
    sharedSiteId = shared.id;
    hiddenSiteId = hidden.id;

    await prisma.media.create({
      data: {
        siteId: ownedSiteId,
        r2Key: `media/${ownedSiteId}/hero.webp`,
        mimeType: "image/webp",
        sizeBytes: 2048,
        uploadedById: ownerId,
      },
    });
  });

  afterAll(async () => {
    await prisma.site.deleteMany({
      where: { id: { in: [ownedSiteId, sharedSiteId, hiddenSiteId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, collaboratorId] } },
    });
  });

  it("lists only websites the user owns or collaborates on", async () => {
    const ownerSites = await listDashboardSites(ownerId);
    const collaboratorSites = await listDashboardSites(collaboratorId);

    expect(ownerSites.map((site) => site.id).sort()).toEqual(
      [ownedSiteId, sharedSiteId].sort(),
    );
    expect(collaboratorSites.map((site) => site.id).sort()).toEqual(
      [sharedSiteId, hiddenSiteId].sort(),
    );
    expect(collaboratorSites.some((site) => site.id === ownedSiteId)).toBe(
      false,
    );
  });

  it("matches usage figures to the database", async () => {
    const data = await getDashboardData(ownerId);
    const ownedCount = await prisma.site.count({
      where: { ownerId, deletedAt: null },
    });
    const storage = await prisma.media.aggregate({
      where: {
        site: { ownerId, deletedAt: null },
      },
      _sum: { sizeBytes: true },
    });

    expect(data.usage.websitesUsed).toBe(ownedCount);
    expect(data.usage.websitesUsed).toBe(2);
    expect(data.usage.websitesLimit).toBe(2);
    expect(data.usage.storageUsedBytes).toBe(storage._sum.sizeBytes ?? 0);
    expect(data.usage.storageUsedBytes).toBe(2048);
    expect(data.usage.storageLimitBytes).toBe(104857600);
  });

  it("filters websites by name and status", async () => {
    const sites = await listDashboardSites(ownerId);
    expect(filterDashboardSites(sites, "Owned", "ALL")).toHaveLength(1);
    expect(filterDashboardSites(sites, "", "DRAFT")).toHaveLength(2);
    expect(filterDashboardSites(sites, "missing", "ALL")).toHaveLength(0);
  });
});
