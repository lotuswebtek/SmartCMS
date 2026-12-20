import { afterAll, beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { ForbiddenError } from "@/server/auth/errors";
import { prisma } from "@/server/db/prisma";
import {
  authorizeMediaUploadForUser,
  deleteMediaForUser,
  getMediaForUser,
  listMediaForUser,
  MediaError,
  uploadMediaForUser,
} from "./media";

const suffix = Date.now().toString();

async function samplePng(width = 1600, height = 900): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 20, g: 80, b: 140 },
    },
  })
    .png()
    .toBuffer();
}

describe("media library", () => {
  let ownerId = "";
  let strangerId = "";
  let viewerId = "";
  let siteId = "";
  let otherSiteId = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        clerkUserId: `user_media_owner_${suffix}`,
        email: `media-owner-${suffix}@example.com`,
        displayName: "Owner",
      },
    });
    const stranger = await prisma.user.create({
      data: {
        clerkUserId: `user_media_stranger_${suffix}`,
        email: `media-stranger-${suffix}@example.com`,
        displayName: "Stranger",
      },
    });
    const viewer = await prisma.user.create({
      data: {
        clerkUserId: `user_media_viewer_${suffix}`,
        email: `media-viewer-${suffix}@example.com`,
        displayName: "Viewer",
      },
    });
    ownerId = owner.id;
    strangerId = stranger.id;
    viewerId = viewer.id;

    const site = await prisma.site.create({
      data: {
        ownerId,
        name: `Media Site ${suffix}`,
        subdomain: `media-${suffix}`,
        members: {
          create: [
            { userId: ownerId, role: "OWNER" },
            { userId: viewerId, role: "VIEWER" },
          ],
        },
      },
    });
    const other = await prisma.site.create({
      data: {
        ownerId: strangerId,
        name: `Other Media ${suffix}`,
        subdomain: `media-other-${suffix}`,
        members: { create: { userId: strangerId, role: "OWNER" } },
      },
    });
    siteId = site.id;
    otherSiteId = other.id;
  });

  afterAll(async () => {
    await prisma.site.deleteMany({
      where: { id: { in: [siteId, otherSiteId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, strangerId, viewerId] } },
    });
    await prisma.$disconnect();
  });

  it("refuses a 6 MB file, an SVG, and an upload over the storage limit", async () => {
    const tooBig = Buffer.alloc(6 * 1024 * 1024, 0xff);
    tooBig[0] = 0xff;
    tooBig[1] = 0xd8;
    tooBig[2] = 0xff;

    await expect(
      authorizeMediaUploadForUser(ownerId, {
        siteId,
        fileName: "huge.jpg",
        byteSize: tooBig.byteLength,
        mimeType: "image/jpeg",
      }),
    ).rejects.toThrow("5 MB");

    await expect(
      uploadMediaForUser(ownerId, {
        siteId,
        fileName: "icon.svg",
        mimeType: "image/svg+xml",
        bytes: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
      }),
    ).rejects.toThrow("SVG");

    await prisma.usageLimit.create({
      data: {
        userId: ownerId,
        storageBytesPerAccount: 100,
      },
    });
    await expect(
      uploadMediaForUser(ownerId, {
        siteId,
        fileName: "small.png",
        mimeType: "image/png",
        bytes: await samplePng(40, 40),
      }),
    ).rejects.toBeInstanceOf(MediaError);
    await prisma.usageLimit.delete({ where: { userId: ownerId } });
  });

  it("stores several sizes and keeps media isolated by site", async () => {
    const uploaded = await uploadMediaForUser(ownerId, {
      siteId,
      fileName: "hero.png",
      mimeType: "image/png",
      bytes: await samplePng(),
      altText: "Hero image",
    });

    expect(uploaded.variants.length).toBeGreaterThan(1);
    expect(uploaded.srcSet).toContain("400w");
    expect(uploaded.srcSet).toContain("800w");

    await expect(listMediaForUser(strangerId, siteId)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(
      getMediaForUser(strangerId, siteId, uploaded.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      deleteMediaForUser(strangerId, { siteId, mediaId: uploaded.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      getMediaForUser(ownerId, otherSiteId, uploaded.id),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      uploadMediaForUser(viewerId, {
        siteId,
        fileName: "viewer.png",
        mimeType: "image/png",
        bytes: await samplePng(40, 40),
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
