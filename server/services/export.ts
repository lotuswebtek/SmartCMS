import { createZip } from "@/lib/zip";
import { prisma } from "@/server/db/prisma";
import { publicMediaUrl } from "@/server/storage/objects";

export async function exportAccountZip(userId: string): Promise<Buffer> {
  const sites = await prisma.site.findMany({
    where: { ownerId: userId, deletedAt: null },
    include: {
      pages: true,
      posts: true,
      settings: true,
      media: { where: { deletedAt: null } },
    },
  });

  const files: Array<{ name: string; data: string }> = [];
  for (const site of sites) {
    const folder = site.subdomain;
    files.push({
      name: `${folder}/pages.json`,
      data: JSON.stringify(
        site.pages.map((page) => ({
          slug: page.slug,
          title: page.title,
          status: page.status,
          seoTitle: page.seoTitle,
          metaDescription: page.metaDescription,
          content: page.content,
        })),
        null,
        2,
      ),
    });
    for (const page of site.pages) {
      const body =
        page.content && typeof page.content === "object"
          ? JSON.stringify(page.content)
          : "";
      files.push({
        name: `${folder}/pages/${page.slug}.html`,
        data: `<!doctype html><html><head><title>${page.title}</title></head><body>${body}</body></html>`,
      });
    }
    files.push({
      name: `${folder}/posts.json`,
      data: JSON.stringify(
        site.posts.map((post) => ({
          slug: post.slug,
          title: post.title,
          status: post.status,
          seoTitle: post.seoTitle,
          metaDescription: post.metaDescription,
          body: post.body,
        })),
        null,
        2,
      ),
    });
    for (const post of site.posts) {
      files.push({
        name: `${folder}/posts/${post.slug}.html`,
        data: `<!doctype html><html><head><title>${post.title}</title></head><body>${post.body}</body></html>`,
      });
    }
    files.push({
      name: `${folder}/settings.json`,
      data: JSON.stringify(site.settings ?? {}, null, 2),
    });
    files.push({
      name: `${folder}/media.json`,
      data: JSON.stringify(
        site.media.map((item) => ({
          name: item.originalName,
          altText: item.altText,
          url: publicMediaUrl(item.r2Key),
        })),
        null,
        2,
      ),
    });
  }

  files.push({
    name: "README.txt",
    data: "SmartCMS account export. Pages and posts are included as JSON and HTML. Media files are listed with links.\n",
  });
  return createZip(files);
}
