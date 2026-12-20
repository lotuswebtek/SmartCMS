import { clerkClient } from "@clerk/nextjs/server";
import {
  mediaObjectKey,
  mediaVariantWidths,
  MEDIA_MAX_EDGE,
} from "@/lib/media";
import { prisma } from "@/server/db/prisma";
import { sendTransactionalEmail } from "@/server/services/email";
import { purgeExpiredMedia } from "@/server/services/media";
import {
  findInactiveDrafts,
  SITE_RECOVERY_DAYS,
} from "@/server/services/sites";
import { deleteMediaObject } from "@/server/storage/objects";

async function hardDeleteSite(siteId: string) {
  const media = await prisma.media.findMany({ where: { siteId } });
  for (const item of media) {
    const widths = new Set<number>([
      ...mediaVariantWidths(item.width ?? MEDIA_MAX_EDGE),
      ...mediaVariantWidths(MEDIA_MAX_EDGE),
      item.width ?? MEDIA_MAX_EDGE,
    ]);
    await Promise.all(
      [...widths].map((width) =>
        deleteMediaObject(mediaObjectKey(item.siteId, item.id, width)),
      ),
    );
  }
  await prisma.site.delete({ where: { id: siteId } });
}

export async function purgeExpiredDeletedSites(now = new Date()) {
  const cutoff = new Date(
    now.getTime() - SITE_RECOVERY_DAYS * 24 * 60 * 60 * 1000,
  );
  const expired = await prisma.site.findMany({
    where: { deletedAt: { lte: cutoff } },
    select: { id: true },
  });
  for (const site of expired) {
    await hardDeleteSite(site.id);
  }
  return expired.length;
}

export async function processInactiveDrafts(now = new Date()) {
  const drafts = await findInactiveDrafts(now);
  let warned = 0;
  let deleted = 0;
  const fiveMonths = new Date(now);
  fiveMonths.setMonth(fiveMonths.getMonth() - 5);
  const fiveAndHalf = new Date(now);
  fiveAndHalf.setMonth(fiveAndHalf.getMonth() - 5);
  fiveAndHalf.setDate(fiveAndHalf.getDate() - 15);

  const warningCandidates = await prisma.site.findMany({
    where: {
      deletedAt: null,
      status: "DRAFT",
      firstPublishedAt: null,
      lastEditedAt: { lte: fiveMonths },
    },
    include: { owner: true },
  });

  for (const site of warningCandidates) {
    if (site.deletionWarningCount === 0) {
      await sendTransactionalEmail({
        to: site.owner.email,
        subject: `${site.name} will be deleted if it stays inactive`,
        text: `${site.name} has not been edited for five months. It will be deleted after six months of inactivity unless you edit or publish it.`,
      });
      await prisma.site.update({
        where: { id: site.id },
        data: { deletionWarningCount: 1 },
      });
      warned += 1;
    } else if (
      site.deletionWarningCount === 1 &&
      site.lastEditedAt <= fiveAndHalf
    ) {
      await sendTransactionalEmail({
        to: site.owner.email,
        subject: `${site.name} is scheduled for deletion`,
        text: `${site.name} is still inactive. This is the second warning. The website will be deleted after six months of inactivity.`,
      });
      await prisma.site.update({
        where: { id: site.id },
        data: { deletionWarningCount: 2 },
      });
      warned += 1;
    }
  }

  for (const site of drafts) {
    await hardDeleteSite(site.id);
    deleted += 1;
  }
  return { warned, deleted };
}

export async function purgeDueAccounts(now = new Date()) {
  const due = await prisma.user.findMany({
    where: {
      status: "PENDING_DELETION",
      deletionScheduledFor: { lte: now },
    },
  });
  for (const user of due) {
    const sites = await prisma.site.findMany({
      where: { ownerId: user.id },
      select: { id: true },
    });
    for (const site of sites) {
      await hardDeleteSite(site.id);
    }
    await prisma.user.delete({ where: { id: user.id } });
    try {
      const client = await clerkClient();
      await client.users.deleteUser(user.clerkUserId);
    } catch {
      // Local seeded users may not exist in Clerk.
    }
  }
  return due.length;
}

export async function runCleanupJobs() {
  const sites = await purgeExpiredDeletedSites();
  const media = await purgeExpiredMedia();
  const drafts = await processInactiveDrafts();
  const accounts = await purgeDueAccounts();
  return { sites, media, drafts, accounts };
}
