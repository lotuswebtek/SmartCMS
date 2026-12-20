import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/prisma";
import { resolvePublicSite } from "@/server/services/publishing";
import {
  decideAbuseReport,
  listAbuseReports,
  submitAbuseReport,
} from "@/server/services/moderation";

const suffix = Date.now().toString();

describe("abuse moderation", () => {
  let ownerId = "";
  let adminId = "";
  let siteId = "";
  let subdomain = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        clerkUserId: `user_mod_owner_${suffix}`,
        email: `mod-owner-${suffix}@example.com`,
        displayName: "Mod Owner",
      },
    });
    const admin = await prisma.user.create({
      data: {
        clerkUserId: `user_mod_admin_${suffix}`,
        email: `mod-admin-${suffix}@example.com`,
        displayName: "Mod Admin",
        platformRoles: { create: { role: "ADMIN" } },
      },
    });
    ownerId = owner.id;
    adminId = admin.id;
    subdomain = `mod-${suffix}`;
    const site = await prisma.site.create({
      data: {
        ownerId,
        name: "Moderation Site",
        subdomain,
        status: "PUBLISHED",
        firstPublishedAt: new Date(),
        publishedAt: new Date(),
      },
    });
    siteId = site.id;
  });

  afterAll(async () => {
    await prisma.activityLog.deleteMany({
      where: { actorId: { in: [ownerId, adminId] } },
    });
    await prisma.abuseReport.deleteMany({ where: { siteId } });
    await prisma.site.deleteMany({ where: { id: siteId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, adminId] } } });
  });

  it("queues a public report and suspends the site", async () => {
    await submitAbuseReport({
      siteAddress: subdomain,
      category: "spam",
      description: "This website is sending spam messages.",
      clientKey: `test-${suffix}`,
    });
    const reports = await listAbuseReports(adminId, "OPEN");
    const report = reports.find((item) => item.siteId === siteId);
    expect(report).toBeTruthy();
    await decideAbuseReport({
      adminId,
      reportId: report!.id,
      decision: "SITE_SUSPENDED",
      reason: "Confirmed spam.",
    });
    const resolved = await resolvePublicSite(subdomain);
    expect(resolved.kind).toBe("unavailable");
    const log = await prisma.activityLog.findFirst({
      where: { action: "admin.moderation_decision", targetId: report!.id },
    });
    expect(log?.metadata).toMatchObject({ reviewerName: "Mod Admin" });
  });
});
