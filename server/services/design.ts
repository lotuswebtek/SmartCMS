import type { EditorProject, SiteRole } from "@/generated/prisma/client";
import {
  imagesMissingAlt,
  sanitizeDesignCss,
  sanitizeDesignHtml,
  sanitizeDesignProject,
} from "@/lib/design-sanitize";
import { parseTemplateDefinition } from "@/lib/templates/definition";
import { roleAllows, type SiteAction } from "@/server/auth/permissions";
import { ForbiddenError } from "@/server/auth/errors";
import { prisma } from "@/server/db/prisma";
import { requireSiteId, withSiteId } from "@/server/db/site-scope";
import { ensureRequiredFooterLinks } from "@/lib/footer-lock";
import { writeActivityLog } from "@/server/services/activity-log";

export class DesignError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DesignError";
  }
}

export type DesignBlock = {
  id: string;
  label: string;
  category: string;
  content: string;
};

async function requireMemberAction(
  userId: string,
  siteId: string,
  action: SiteAction,
): Promise<{ role: SiteRole }> {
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

  return { role: membership.role };
}

async function loadSiteTemplate(siteId: string) {
  const site = await prisma.site.findUnique({
    where: { id: requireSiteId(siteId) },
    include: { templateVersion: true },
  });
  if (!site?.templateVersion) {
    return null;
  }
  try {
    return parseTemplateDefinition(site.templateVersion.definition);
  } catch {
    return null;
  }
}

export async function listDesignPagesForUser(userId: string, siteId: string) {
  await requireMemberAction(userId, siteId, "design");
  return prisma.page.findMany({
    where: withSiteId(siteId),
    orderBy: { title: "asc" },
  });
}

export async function getDesignEditorForUser(
  userId: string,
  siteId: string,
  pageId: string,
) {
  const access = await requireMemberAction(userId, siteId, "design");
  const page = await prisma.page.findFirst({
    where: withSiteId(siteId, { id: pageId }),
  });
  if (!page) {
    throw new DesignError("That page was not found.");
  }

  let project = await prisma.editorProject.findFirst({
    where: withSiteId(siteId, { pageId: page.id }),
  });
  if (!project) {
    project = await prisma.editorProject.create({
      data: {
        siteId,
        pageId: page.id,
        project: {
          pages: [
            {
              name: page.title,
              component: `<section class="p-6"><h1>${page.title}</h1></section>`,
            },
          ],
          styles: [],
          assets: [],
        },
        html: `<section class="p-6"><h1>${page.title}</h1></section>`,
        css: "",
      },
    });
  }

  const definition = await loadSiteTemplate(siteId);
  return {
    ...access,
    page,
    project,
    blocks: definition?.grapesBlocks ?? [],
  };
}

export async function saveDesignForUser(
  userId: string,
  input: {
    siteId: string;
    pageId: string;
    project: unknown;
    html: string;
    css: string;
  },
): Promise<EditorProject> {
  await requireMemberAction(userId, input.siteId, "design");
  const siteId = requireSiteId(input.siteId);
  const page = await prisma.page.findFirst({
    where: withSiteId(siteId, { id: input.pageId }),
  });
  if (!page) {
    throw new DesignError("That page was not found.");
  }

  let html: string;
  try {
    html = sanitizeDesignHtml(input.html);
  } catch (error) {
    throw new DesignError(
      error instanceof Error
        ? error.message
        : "The design HTML could not be saved.",
    );
  }
  if (imagesMissingAlt(html)) {
    throw new DesignError("Every image needs alt text before saving.");
  }
  const site = await prisma.site.findUnique({
    where: { id: siteId },
    select: { subdomain: true },
  });
  html = ensureRequiredFooterLinks(html, site?.subdomain ?? siteId);

  const css = sanitizeDesignCss(input.css);
  let project: unknown;
  try {
    project = sanitizeDesignProject(input.project);
  } catch (error) {
    throw new DesignError(
      error instanceof Error
        ? error.message
        : "The design project could not be saved.",
    );
  }

  const existing = await prisma.editorProject.findFirst({
    where: withSiteId(siteId, { pageId: page.id }),
  });

  const saved = existing
    ? await prisma.editorProject.update({
        where: { id: existing.id },
        data: {
          project: project as object,
          html,
          css,
          version: existing.version + 1,
        },
      })
    : await prisma.editorProject.create({
        data: {
          siteId,
          pageId: page.id,
          project: project as object,
          html,
          css,
          version: 1,
        },
      });

  await prisma.site.update({
    where: { id: siteId },
    data: { lastEditedAt: new Date() },
  });
  await writeActivityLog({
    actorId: userId,
    action: "design.saved",
    targetType: "page",
    targetId: page.id,
    siteId,
    metadata: { version: saved.version },
  });

  return saved;
}

export async function getDesignPreviewForUser(
  userId: string,
  siteId: string,
  pageId: string,
) {
  await requireMemberAction(userId, siteId, "view");
  const page = await prisma.page.findFirst({
    where: withSiteId(siteId, { id: pageId }),
  });
  if (!page) {
    throw new DesignError("That page was not found.");
  }
  const project = await prisma.editorProject.findFirst({
    where: withSiteId(siteId, { pageId: page.id }),
  });
  return { page, project };
}

export async function getPublishedDesignedPage(
  subdomain: string,
  slug: string,
): Promise<{
  siteName: string;
  html: string;
  css: string;
} | null> {
  const { getPublishedPage } = await import("@/server/services/publishing");
  const published = await getPublishedPage(subdomain, slug);
  if (!published?.page.html) {
    return null;
  }

  return {
    siteName: published.siteName,
    html: published.page.html,
    css: published.page.css,
  };
}
