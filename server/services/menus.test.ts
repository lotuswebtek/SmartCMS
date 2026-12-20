import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/server/auth/errors";
import { prisma } from "@/server/db/prisma";
import {
  getMenusForUser,
  getPublishedSiteChrome,
  MenuError,
  saveMenuForUser,
} from "./menus";
import { publishSiteForUser } from "./publishing";

const suffix = Date.now().toString();

describe("menus", () => {
  let ownerId = "";
  let editorId = "";
  let designerId = "";
  let siteId = "";
  let subdomain = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        clerkUserId: `user_menu_owner_${suffix}`,
        email: `menu-owner-${suffix}@example.com`,
        displayName: "Owner",
      },
    });
    const editor = await prisma.user.create({
      data: {
        clerkUserId: `user_menu_editor_${suffix}`,
        email: `menu-editor-${suffix}@example.com`,
        displayName: "Editor",
      },
    });
    const designer = await prisma.user.create({
      data: {
        clerkUserId: `user_menu_designer_${suffix}`,
        email: `menu-designer-${suffix}@example.com`,
        displayName: "Designer",
      },
    });
    ownerId = owner.id;
    editorId = editor.id;
    designerId = designer.id;
    subdomain = `menu-${suffix}`;

    const site = await prisma.site.create({
      data: {
        ownerId,
        name: `Menu Site ${suffix}`,
        subdomain,
        status: "PUBLISHED",
        members: {
          create: [
            { userId: ownerId, role: "OWNER" },
            { userId: editorId, role: "EDITOR" },
            { userId: designerId, role: "DESIGNER" },
          ],
        },
        pages: {
          create: [
            {
              title: "Home",
              slug: "home",
              status: "PUBLISHED",
              content: { heading: "Home", body: "Welcome" },
            },
            {
              title: "About",
              slug: "about",
              status: "PUBLISHED",
              content: { heading: "About", body: "About us" },
            },
          ],
        },
        menus: {
          create: [
            {
              key: "header",
              items: [
                { label: "Home", href: "home" },
                { label: "About", href: "about" },
              ],
            },
            {
              key: "footer",
              items: [
                { label: "Built with SmartCMS", href: "built-with" },
                { label: "Report abuse", href: "report-abuse" },
              ],
            },
          ],
        },
      },
    });
    siteId = site.id;
  });

  afterAll(async () => {
    await prisma.site.deleteMany({ where: { id: siteId } });
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, editorId, designerId] } },
    });
    await prisma.$disconnect();
  });

  it("lets an editor rename and reorder items, then shows them on the published site", async () => {
    const original = await getPublishedSiteChrome(subdomain);
    expect(original?.header.map((item) => item.label)).toEqual([
      "Home",
      "About",
    ]);

    await saveMenuForUser(editorId, {
      siteId,
      key: "header",
      items: [
        {
          id: "about",
          label: "Our story",
          type: "page",
          target: "about",
          children: [],
        },
        {
          id: "home",
          label: "Start",
          type: "page",
          target: "home",
          children: [],
        },
      ],
    });

    const loaded = await getMenusForUser(editorId, siteId);
    expect(loaded.header.map((item) => item.label)).toEqual([
      "Our story",
      "Start",
    ]);

    const beforePublish = await getPublishedSiteChrome(subdomain);
    expect(beforePublish?.header.map((item) => item.label)).toEqual([
      "Home",
      "About",
    ]);

    await publishSiteForUser(editorId, { siteId, emailVerified: true });

    const chrome = await getPublishedSiteChrome(subdomain);
    expect(chrome?.header.map((item) => item.label)).toEqual([
      "Our story",
      "Start",
    ]);
    expect(chrome?.header[0]?.href).toBe("/about");
  });

  it("refuses javascript links and blocks designers from saving", async () => {
    await expect(
      saveMenuForUser(ownerId, {
        siteId,
        key: "header",
        items: [
          {
            id: "bad",
            label: "Bad",
            type: "external",
            target: "javascript:alert(1)",
            children: [],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(MenuError);

    await expect(
      saveMenuForUser(designerId, {
        siteId,
        key: "header",
        items: [
          {
            id: "home",
            label: "Home",
            type: "page",
            target: "home",
            children: [],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
