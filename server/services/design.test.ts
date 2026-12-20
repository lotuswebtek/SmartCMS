import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/server/auth/errors";
import { prisma } from "@/server/db/prisma";
import { getDesignEditorForUser, saveDesignForUser } from "./design";

const suffix = Date.now().toString();

describe("visual editor", () => {
  let ownerId = "";
  let designerId = "";
  let editorId = "";
  let viewerId = "";
  let siteId = "";
  let pageId = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        clerkUserId: `user_design_owner_${suffix}`,
        email: `design-owner-${suffix}@example.com`,
        displayName: "Owner",
      },
    });
    const designer = await prisma.user.create({
      data: {
        clerkUserId: `user_design_designer_${suffix}`,
        email: `design-designer-${suffix}@example.com`,
        displayName: "Designer",
      },
    });
    const editor = await prisma.user.create({
      data: {
        clerkUserId: `user_design_editor_${suffix}`,
        email: `design-editor-${suffix}@example.com`,
        displayName: "Editor",
      },
    });
    const viewer = await prisma.user.create({
      data: {
        clerkUserId: `user_design_viewer_${suffix}`,
        email: `design-viewer-${suffix}@example.com`,
        displayName: "Viewer",
      },
    });
    ownerId = owner.id;
    designerId = designer.id;
    editorId = editor.id;
    viewerId = viewer.id;

    const site = await prisma.site.create({
      data: {
        ownerId,
        name: `Design Site ${suffix}`,
        subdomain: `design-${suffix}`,
        members: {
          create: [
            { userId: ownerId, role: "OWNER" },
            { userId: designerId, role: "DESIGNER" },
            { userId: editorId, role: "EDITOR" },
            { userId: viewerId, role: "VIEWER" },
          ],
        },
        pages: {
          create: {
            title: "Home",
            slug: "home",
            content: { heading: "Home", body: "Welcome" },
          },
        },
      },
      include: { pages: true },
    });
    siteId = site.id;
    pageId = site.pages[0]!.id;
  });

  afterAll(async () => {
    await prisma.site.deleteMany({ where: { id: siteId } });
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, designerId, editorId, viewerId] } },
    });
    await prisma.$disconnect();
  });

  it("lets a designer save and reload a design, and blocks editors and viewers", async () => {
    const saved = await saveDesignForUser(designerId, {
      siteId,
      pageId,
      project: {
        pages: [
          {
            name: "Home",
            component:
              '<section class="p-8" style="background:#f0fdf4"><h1>Designed home</h1></section>',
          },
        ],
        styles: [],
        assets: [],
      },
      html: '<section class="p-8" style="background:#f0fdf4"><h1>Designed home</h1></section>',
      css: ".p-8{padding:2rem}",
    });
    expect(saved.version).toBeGreaterThan(0);
    expect(saved.html).toContain("Designed home");

    const loaded = await getDesignEditorForUser(designerId, siteId, pageId);
    expect(loaded.project.html).toContain("Designed home");
    expect(loaded.project.css).toContain("padding:2rem");

    await expect(
      saveDesignForUser(editorId, {
        siteId,
        pageId,
        project: {},
        html: "<p>Nope</p>",
        css: "",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      saveDesignForUser(viewerId, {
        siteId,
        pageId,
        project: {},
        html: "<p>Nope</p>",
        css: "",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("strips script tags and onclick attributes on save", async () => {
    const saved = await saveDesignForUser(ownerId, {
      siteId,
      pageId,
      project: {
        pages: [
          {
            component: {
              attributes: { onclick: "alert(1)" },
              content: `<p onclick="alert(1)">Safe text</p><script>alert(1)</script>`,
            },
          },
        ],
      },
      html: `<section onclick="alert(1)"><p>Safe text</p><script>alert(1)</script></section>`,
      css: "",
    });
    expect(saved.html).toContain("Safe text");
    expect(saved.html).not.toContain("<script");
    expect(saved.html).not.toContain("onclick");
    expect(JSON.stringify(saved.project)).not.toContain("onclick");
  });
});
