import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/prisma";
import {
  getLimitsForUser,
  saveUserLimitOverride,
} from "@/server/services/limits";
import { createWebsiteForUser } from "@/server/services/sites";
import { ensureBuiltInTemplates } from "@/server/services/templates";

const suffix = Date.now().toString();

describe("fair-use limits", () => {
  let userId = "";

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        clerkUserId: `user_limit_${suffix}`,
        email: `limit-${suffix}@example.com`,
        displayName: "Limit User",
      },
    });
    userId = user.id;
    await ensureBuiltInTemplates();
    await saveUserLimitOverride(userId, {
      websitesPerAccount: 1,
      pagesPerWebsite: 30,
      postsPerWebsite: 100,
      storageBytesPerAccount: 104857600,
      maxImageBytes: 5242880,
      collaboratorsPerWebsite: 3,
      revisionsPerPage: 10,
    });
  });

  afterAll(async () => {
    await prisma.activityLog.deleteMany({ where: { actorId: userId } });
    await prisma.site.deleteMany({ where: { ownerId: userId } });
    await prisma.usageLimit.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  it("refuses the next website and an override can raise the limit", async () => {
    expect((await getLimitsForUser(userId)).websitesPerAccount).toBe(1);
    await createWebsiteForUser(
      { id: userId },
      {
        name: "Only Site",
        subdomain: `limit-${suffix}`,
        templateSlug: "reference",
      },
    );
    await expect(
      createWebsiteForUser(
        { id: userId },
        {
          name: "Second Site",
          subdomain: `limit-two-${suffix}`,
          templateSlug: "reference",
        },
      ),
    ).rejects.toThrow(/limit of 1 websites/);

    await saveUserLimitOverride(userId, {
      websitesPerAccount: 2,
      pagesPerWebsite: 30,
      postsPerWebsite: 100,
      storageBytesPerAccount: 104857600,
      maxImageBytes: 5242880,
      collaboratorsPerWebsite: 3,
      revisionsPerPage: 10,
    });
    expect((await getLimitsForUser(userId)).websitesPerAccount).toBe(2);
  });
});
