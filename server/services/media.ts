import sharp from "sharp";
import type { Media, SiteRole } from "@/generated/prisma/client";
import {
  detectUploadType,
  extensionLooksLikeSvg,
  isAllowedImageMimeType,
  MAX_IMAGE_UPLOAD_BYTES,
  MEDIA_MAX_EDGE,
  MEDIA_SOFT_DELETE_DAYS,
  mediaObjectKey,
  mediaVariantWidths,
  requireAltText,
} from "@/lib/media";
import { roleAllows, type SiteAction } from "@/server/auth/permissions";
import { ForbiddenError } from "@/server/auth/errors";
import { prisma } from "@/server/db/prisma";
import { requireSiteId, withSiteId } from "@/server/db/site-scope";
import { writeActivityLog } from "@/server/services/activity-log";
import { getLimitsForUser } from "@/server/services/limits";
import {
  deleteMediaObject,
  publicMediaUrl,
  putMediaObject,
} from "@/server/storage/objects";

export class MediaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaError";
  }
}

export type MediaUsage = {
  kind: "page" | "post" | "settings" | "design";
  label: string;
};

export type MediaView = Media & {
  url: string;
  srcSet: string;
  variants: Array<{ width: number; url: string }>;
};

async function requireMemberAction(
  userId: string,
  siteId: string,
  action: SiteAction,
): Promise<{ role: SiteRole; ownerId: string }> {
  const scopedSiteId = requireSiteId(siteId);
  const membership = await prisma.siteMember.findUnique({
    where: { siteId_userId: { siteId: scopedSiteId, userId } },
  });
  if (!membership || !roleAllows(membership.role, action)) {
    throw new ForbiddenError();
  }

  const site = await prisma.site.findUnique({ where: { id: scopedSiteId } });
  if (!site || site.deletedAt) {
    throw new ForbiddenError("This website is not available.");
  }

  return { role: membership.role, ownerId: site.ownerId };
}

async function getStorageLimit(ownerId: string): Promise<number> {
  const { getLimitsForUser } = await import("@/server/services/limits");
  return (await getLimitsForUser(ownerId)).storageBytesPerAccount;
}

async function getStorageUsed(ownerId: string): Promise<number> {
  const sites = await prisma.site.findMany({
    where: { ownerId, deletedAt: null },
    select: { id: true },
  });
  if (sites.length === 0) {
    return 0;
  }
  const usage = await prisma.media.aggregate({
    where: { siteId: { in: sites.map((site) => site.id) } },
    _sum: { sizeBytes: true },
  });
  return usage._sum.sizeBytes ?? 0;
}

function assertUploadMeta(input: {
  fileName: string;
  byteSize: number;
  mimeType?: string;
}) {
  if (
    extensionLooksLikeSvg(input.fileName) ||
    input.mimeType === "image/svg+xml"
  ) {
    throw new MediaError("SVG files are not allowed.");
  }
  if (input.byteSize > MAX_IMAGE_UPLOAD_BYTES) {
    throw new MediaError("Images must be 5 MB or smaller.");
  }
  if (input.byteSize <= 0) {
    throw new MediaError("Choose an image to upload.");
  }
  if (input.mimeType && !isAllowedImageMimeType(input.mimeType)) {
    throw new MediaError("Only JPG, PNG, WebP and GIF images are allowed.");
  }
}

async function assertStorageAvailable(ownerId: string, extraBytes: number) {
  const [used, limit] = await Promise.all([
    getStorageUsed(ownerId),
    getStorageLimit(ownerId),
  ]);
  if (used + extraBytes > limit) {
    throw new MediaError(
      "This account has reached its 100 MB media storage limit.",
    );
  }
}

function toView(media: Media): MediaView {
  const widths = mediaVariantWidths(media.width ?? MEDIA_MAX_EDGE);
  const variants = widths.map((width) => ({
    width,
    url: publicMediaUrl(mediaObjectKey(media.siteId, media.id, width)),
  }));
  const largest = variants[variants.length - 1];
  return {
    ...media,
    url: largest?.url ?? publicMediaUrl(media.r2Key),
    srcSet: variants
      .map((variant) => `${variant.url} ${variant.width}w`)
      .join(", "),
    variants,
  };
}

async function processAndStore(options: {
  siteId: string;
  mediaId: string;
  bytes: Buffer;
}): Promise<{
  width: number;
  height: number;
  sizeBytes: number;
  r2Key: string;
}> {
  const detected = detectUploadType(options.bytes);
  if (detected === "image/svg+xml") {
    throw new MediaError("SVG files are not allowed.");
  }
  if (!detected) {
    throw new MediaError("Only JPG, PNG, WebP and GIF images are allowed.");
  }

  const pipeline = sharp(options.bytes, {
    animated: true,
    failOn: "none",
  }).rotate();
  const metadata = await pipeline.metadata();
  const sourceWidth = metadata.width ?? MEDIA_MAX_EDGE;
  const processed = pipeline.resize({
    width: MEDIA_MAX_EDGE,
    height: MEDIA_MAX_EDGE,
    fit: "inside",
    withoutEnlargement: true,
  });

  const fullBuffer = await processed.webp({ quality: 82 }).toBuffer();
  const fullMeta = await sharp(fullBuffer, { animated: true }).metadata();
  const width = fullMeta.width ?? Math.min(sourceWidth, MEDIA_MAX_EDGE);
  const height = fullMeta.height ?? metadata.height ?? width;
  const widths = mediaVariantWidths(width);

  let sizeBytes = 0;
  for (const variantWidth of widths) {
    const buffer =
      variantWidth === width
        ? fullBuffer
        : await sharp(fullBuffer, { animated: true })
            .resize({ width: variantWidth, withoutEnlargement: true })
            .webp({ quality: 80 })
            .toBuffer();
    const key = mediaObjectKey(options.siteId, options.mediaId, variantWidth);
    await putMediaObject(key, buffer, "image/webp");
    sizeBytes += buffer.byteLength;
  }

  return {
    width,
    height,
    sizeBytes,
    r2Key: mediaObjectKey(options.siteId, options.mediaId, width),
  };
}

async function deleteStoredVariants(media: Media) {
  const widths = new Set<number>([
    ...mediaVariantWidths(media.width ?? MEDIA_MAX_EDGE),
    ...mediaVariantWidths(MEDIA_MAX_EDGE),
    media.width ?? MEDIA_MAX_EDGE,
  ]);
  await Promise.all(
    [...widths].map((width) =>
      deleteMediaObject(mediaObjectKey(media.siteId, media.id, width)),
    ),
  );
}

export async function purgeExpiredMedia(): Promise<number> {
  const cutoff = new Date(
    Date.now() - MEDIA_SOFT_DELETE_DAYS * 24 * 60 * 60 * 1000,
  );
  const expired = await prisma.media.findMany({
    where: { deletedAt: { lte: cutoff } },
  });

  for (const media of expired) {
    await deleteStoredVariants(media);
    await prisma.media.delete({ where: { id: media.id } });
  }

  return expired.length;
}

export async function authorizeMediaUploadForUser(
  userId: string,
  input: {
    siteId: string;
    fileName: string;
    byteSize: number;
    mimeType?: string;
  },
): Promise<{ remainingBytes: number }> {
  const { ownerId } = await requireMemberAction(userId, input.siteId, "edit");
  assertUploadMeta(input);
  const limits = await getLimitsForUser(ownerId);
  if (input.byteSize > limits.maxImageBytes) {
    throw new MediaError("Images must be 5 MB or smaller.");
  }
  await assertStorageAvailable(ownerId, input.byteSize);
  const [used, limit] = await Promise.all([
    getStorageUsed(ownerId),
    getStorageLimit(ownerId),
  ]);
  return { remainingBytes: Math.max(0, limit - used) };
}

export async function listMediaForUser(
  userId: string,
  siteId: string,
  query = "",
): Promise<MediaView[]> {
  await requireMemberAction(userId, siteId, "view");
  await purgeExpiredMedia();
  const search = query.trim();
  const rows = await prisma.media.findMany({
    where: withSiteId(siteId, {
      deletedAt: null,
      ...(search
        ? {
            OR: [
              {
                originalName: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              { altText: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    }),
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toView);
}

export async function getMediaForUser(
  userId: string,
  siteId: string,
  mediaId: string,
): Promise<MediaView> {
  await requireMemberAction(userId, siteId, "view");
  const media = await prisma.media.findFirst({
    where: withSiteId(siteId, { id: mediaId, deletedAt: null }),
  });
  if (!media) {
    throw new MediaError("That file was not found.");
  }
  return toView(media);
}

export async function uploadMediaForUser(
  userId: string,
  input: {
    siteId: string;
    fileName: string;
    mimeType?: string;
    bytes: Buffer;
    altText?: string;
  },
): Promise<MediaView> {
  const { ownerId } = await requireMemberAction(userId, input.siteId, "edit");
  assertUploadMeta({
    fileName: input.fileName,
    byteSize: input.bytes.byteLength,
    mimeType: input.mimeType,
  });
  const limits = await getLimitsForUser(ownerId);
  if (input.bytes.byteLength > limits.maxImageBytes) {
    throw new MediaError("Images must be 5 MB or smaller.");
  }

  const detected = detectUploadType(input.bytes);
  if (detected === "image/svg+xml") {
    throw new MediaError("SVG files are not allowed.");
  }
  if (!detected) {
    throw new MediaError("Only JPG, PNG, WebP and GIF images are allowed.");
  }

  await assertStorageAvailable(ownerId, input.bytes.byteLength);

  const media = await prisma.media.create({
    data: {
      siteId: input.siteId,
      r2Key: "pending",
      originalName: input.fileName.slice(0, 180),
      mimeType: "image/webp",
      sizeBytes: 0,
      uploadedById: userId,
      altText: input.altText?.trim() || null,
    },
  });

  try {
    const stored = await processAndStore({
      siteId: input.siteId,
      mediaId: media.id,
      bytes: input.bytes,
    });
    await assertStorageAvailable(ownerId, stored.sizeBytes);
    const updated = await prisma.media.update({
      where: { id: media.id },
      data: stored,
    });
    await writeActivityLog({
      actorId: userId,
      action: "media.uploaded",
      targetType: "media",
      targetId: media.id,
      siteId: input.siteId,
    });
    return toView(updated);
  } catch (error) {
    await deleteStoredVariants({ ...media, width: MEDIA_MAX_EDGE });
    await prisma.media.delete({ where: { id: media.id } });
    throw error;
  }
}

export async function replaceMediaForUser(
  userId: string,
  input: {
    siteId: string;
    mediaId: string;
    fileName: string;
    mimeType?: string;
    bytes: Buffer;
  },
): Promise<MediaView> {
  const { ownerId } = await requireMemberAction(userId, input.siteId, "edit");
  const media = await prisma.media.findFirst({
    where: withSiteId(input.siteId, { id: input.mediaId, deletedAt: null }),
  });
  if (!media) {
    throw new MediaError("That file was not found.");
  }

  assertUploadMeta({
    fileName: input.fileName,
    byteSize: input.bytes.byteLength,
    mimeType: input.mimeType,
  });
  const replaceLimits = await getLimitsForUser(ownerId);
  if (input.bytes.byteLength > replaceLimits.maxImageBytes) {
    throw new MediaError("Images must be 5 MB or smaller.");
  }
  await assertStorageAvailable(
    ownerId,
    Math.max(0, input.bytes.byteLength - media.sizeBytes),
  );

  const previousWidth = media.width;
  const stored = await processAndStore({
    siteId: input.siteId,
    mediaId: media.id,
    bytes: input.bytes,
  });

  if (previousWidth) {
    const previousWidths = mediaVariantWidths(previousWidth);
    const nextWidths = new Set(mediaVariantWidths(stored.width));
    await Promise.all(
      previousWidths
        .filter((width) => !nextWidths.has(width))
        .map((width) =>
          deleteMediaObject(mediaObjectKey(media.siteId, media.id, width)),
        ),
    );
  }

  const updated = await prisma.media.update({
    where: { id: media.id },
    data: {
      ...stored,
      originalName: input.fileName.slice(0, 180),
      mimeType: "image/webp",
    },
  });
  await writeActivityLog({
    actorId: userId,
    action: "media.replaced",
    targetType: "media",
    targetId: media.id,
    siteId: input.siteId,
  });
  return toView(updated);
}

export async function updateMediaAltTextForUser(
  userId: string,
  input: { siteId: string; mediaId: string; altText: string },
): Promise<MediaView> {
  await requireMemberAction(userId, input.siteId, "edit");
  const media = await prisma.media.findFirst({
    where: withSiteId(input.siteId, { id: input.mediaId, deletedAt: null }),
  });
  if (!media) {
    throw new MediaError("That file was not found.");
  }

  let altText: string;
  try {
    altText = requireAltText(input.altText);
  } catch (error) {
    throw new MediaError(
      error instanceof Error ? error.message : "Enter alt text.",
    );
  }

  const updated = await prisma.media.update({
    where: { id: media.id },
    data: { altText },
  });
  return toView(updated);
}

export async function findMediaUsages(
  siteId: string,
  media: Media,
): Promise<MediaUsage[]> {
  const usages: MediaUsage[] = [];
  const needles = [media.id, media.r2Key, publicMediaUrl(media.r2Key)];

  const pages = await prisma.page.findMany({
    where: withSiteId(siteId),
    select: { title: true, content: true },
  });
  for (const page of pages) {
    const haystack = JSON.stringify(page.content ?? {});
    if (needles.some((needle) => haystack.includes(needle))) {
      usages.push({ kind: "page", label: `Page: ${page.title}` });
    }
  }

  const posts = await prisma.post.findMany({
    where: withSiteId(siteId, { featuredImageId: media.id }),
    select: { title: true },
  });
  for (const post of posts) {
    usages.push({ kind: "post", label: `Post: ${post.title}` });
  }

  const settings = await prisma.siteSettings.findUnique({
    where: { siteId },
  });
  if (settings?.logoMediaId === media.id) {
    usages.push({ kind: "settings", label: "Website logo" });
  }
  if (settings?.faviconMediaId === media.id) {
    usages.push({ kind: "settings", label: "Website favicon" });
  }

  const projects = await prisma.editorProject.findMany({
    where: withSiteId(siteId),
    select: { pageId: true, project: true, html: true },
  });
  for (const project of projects) {
    const haystack = `${JSON.stringify(project.project)}${project.html ?? ""}`;
    if (needles.some((needle) => haystack.includes(needle))) {
      usages.push({ kind: "design", label: "Design editor project" });
    }
  }

  return usages;
}

export async function getMediaUsagesForUser(
  userId: string,
  siteId: string,
  mediaId: string,
): Promise<MediaUsage[]> {
  await requireMemberAction(userId, siteId, "view");
  const media = await prisma.media.findFirst({
    where: withSiteId(siteId, { id: mediaId, deletedAt: null }),
  });
  if (!media) {
    throw new MediaError("That file was not found.");
  }
  return findMediaUsages(siteId, media);
}

export async function deleteMediaForUser(
  userId: string,
  input: { siteId: string; mediaId: string },
): Promise<MediaUsage[]> {
  await requireMemberAction(userId, input.siteId, "edit");
  const media = await prisma.media.findFirst({
    where: withSiteId(input.siteId, { id: input.mediaId, deletedAt: null }),
  });
  if (!media) {
    throw new MediaError("That file was not found.");
  }

  const usages = await findMediaUsages(input.siteId, media);
  await prisma.media.update({
    where: { id: media.id },
    data: { deletedAt: new Date() },
  });
  await writeActivityLog({
    actorId: userId,
    action: "media.deleted",
    targetType: "media",
    targetId: media.id,
    siteId: input.siteId,
    metadata: { usages },
  });
  return usages;
}

export async function getAccountStorageForUser(
  userId: string,
  siteId: string,
): Promise<{ usedBytes: number; limitBytes: number }> {
  const { ownerId } = await requireMemberAction(userId, siteId, "view");
  const [usedBytes, limitBytes] = await Promise.all([
    getStorageUsed(ownerId),
    getStorageLimit(ownerId),
  ]);
  return { usedBytes, limitBytes };
}
