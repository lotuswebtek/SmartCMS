import type { SiteRole } from "@/generated/prisma/client";
import {
  defaultFooterItems,
  defaultHeaderItems,
  MenuValidationError,
  normalizeMenuItems,
  parseMenuItems,
  type MenuItem,
  type MenuKey,
} from "@/lib/menus";
import { parseTemplateDefinition } from "@/lib/templates/definition";
import { roleAllows, type SiteAction } from "@/server/auth/permissions";
import { ForbiddenError } from "@/server/auth/errors";
import { prisma } from "@/server/db/prisma";
import { requireSiteId, withSiteId } from "@/server/db/site-scope";
import { writeActivityLog } from "@/server/services/activity-log";

export class MenuError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MenuError";
  }
}

export type MenuEditorData = {
  role: SiteRole;
  canEdit: boolean;
  siteName: string;
  header: MenuItem[];
  footer: MenuItem[];
  pages: Array<{ slug: string; title: string }>;
  categories: Array<{ slug: string; name: string }>;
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

async function loadTemplateDefaults(siteId: string) {
  const site = await prisma.site.findUnique({
    where: { id: requireSiteId(siteId) },
    include: { templateVersion: true },
  });
  if (!site?.templateVersion) {
    return {
      header: defaultHeaderItems([
        { label: "Home", href: "home" },
        { label: "Blog", href: "blog" },
      ]),
      footer: defaultFooterItems({
        builtWithLabel: "Built with SmartCMS",
        reportAbuseLabel: "Report abuse",
      }),
    };
  }
  try {
    const definition = parseTemplateDefinition(site.templateVersion.definition);
    return {
      header: defaultHeaderItems(definition.navigation),
      footer: defaultFooterItems(definition.footer),
    };
  } catch {
    return {
      header: defaultHeaderItems([{ label: "Home", href: "home" }]),
      footer: defaultFooterItems({
        builtWithLabel: "Built with SmartCMS",
        reportAbuseLabel: "Report abuse",
      }),
    };
  }
}

async function readMenu(siteId: string, key: MenuKey): Promise<MenuItem[]> {
  const existing = await prisma.menu.findFirst({
    where: withSiteId(siteId, { key }),
  });
  if (existing) {
    return normalizeMenuItems(existing.items);
  }
  const defaults = await loadTemplateDefaults(siteId);
  const items = key === "header" ? defaults.header : defaults.footer;
  await prisma.menu.create({
    data: { siteId, key, items },
  });
  return items;
}

async function assertTargetsExist(siteId: string, items: MenuItem[]) {
  const pages = await prisma.page.findMany({
    where: withSiteId(siteId),
    select: { slug: true },
  });
  const categories = await prisma.postCategory.findMany({
    where: withSiteId(siteId),
    select: { slug: true },
  });
  const pageSlugs = new Set(pages.map((page) => page.slug));
  const categorySlugs = new Set(categories.map((category) => category.slug));

  const walk = (list: MenuItem[]) => {
    for (const item of list) {
      if (item.type === "page" && !pageSlugs.has(item.target)) {
        throw new MenuError("Choose a page that belongs to this website.");
      }
      if (item.type === "category" && !categorySlugs.has(item.target)) {
        throw new MenuError("Choose a category that belongs to this website.");
      }
      walk(item.children);
    }
  };
  walk(items);
}

export async function getMenusForUser(
  userId: string,
  siteId: string,
): Promise<MenuEditorData> {
  const access = await requireMemberAction(userId, siteId, "view");
  const site = await prisma.site.findUniqueOrThrow({
    where: { id: requireSiteId(siteId) },
  });
  const [header, footer, pages, categories] = await Promise.all([
    readMenu(siteId, "header"),
    readMenu(siteId, "footer"),
    prisma.page.findMany({
      where: withSiteId(siteId),
      orderBy: { title: "asc" },
      select: { slug: true, title: true },
    }),
    prisma.postCategory.findMany({
      where: withSiteId(siteId),
      orderBy: { name: "asc" },
      select: { slug: true, name: true },
    }),
  ]);

  return {
    role: access.role,
    canEdit: roleAllows(access.role, "edit"),
    siteName: site.name,
    header,
    footer,
    pages,
    categories,
  };
}

export async function saveMenuForUser(
  userId: string,
  input: { siteId: string; key: MenuKey; items: unknown },
): Promise<MenuItem[]> {
  await requireMemberAction(userId, input.siteId, "edit");
  const siteId = requireSiteId(input.siteId);
  if (input.key !== "header" && input.key !== "footer") {
    throw new MenuError("Choose the header or footer menu.");
  }

  let items: MenuItem[];
  try {
    items = parseMenuItems(input.items);
  } catch (error) {
    throw new MenuError(
      error instanceof Error ? error.message : "The menu could not be saved.",
    );
  }
  await assertTargetsExist(siteId, items);

  const existing = await prisma.menu.findFirst({
    where: withSiteId(siteId, { key: input.key }),
  });
  if (existing) {
    await prisma.menu.update({
      where: { id: existing.id },
      data: { items },
    });
  } else {
    await prisma.menu.create({
      data: { siteId, key: input.key, items },
    });
  }

  await prisma.site.update({
    where: { id: siteId },
    data: { lastEditedAt: new Date() },
  });
  await writeActivityLog({
    actorId: userId,
    action: "menu.saved",
    targetType: "menu",
    targetId: input.key,
    siteId,
  });

  return items;
}

export { getPublishedSiteChrome } from "@/server/services/publishing";
export { MenuValidationError };
