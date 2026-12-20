import { siteAddress } from "@/lib/dashboard";
import { normalizeSubdomain } from "@/lib/subdomains";
import { requireSiteAction } from "@/server/auth/current-user";
import { prisma } from "@/server/db/prisma";
import { requireSiteId } from "@/server/db/site-scope";
import { writeActivityLog } from "@/server/services/activity-log";
import { checkSubdomainAvailability } from "@/server/services/sites";

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export function customDomainsEnabled(): boolean {
  return process.env.CUSTOM_DOMAINS_ENABLED === "true";
}

export async function lookupSiteByHostname(hostname: string) {
  const host = hostname.trim().toLowerCase();
  const domain = await prisma.domain.findUnique({
    where: { hostname: host },
    include: { site: true },
  });
  if (!domain || domain.site.deletedAt) {
    return null;
  }
  if (domain.type === "CUSTOM" && domain.verificationStatus !== "VERIFIED") {
    return null;
  }
  return domain.site;
}

export async function changeSubdomainForUser(input: {
  siteId: string;
  subdomain: string;
}) {
  const { user } = await requireSiteAction(input.siteId, "manageSettings");
  const siteId = requireSiteId(input.siteId);
  const site = await prisma.site.findUnique({ where: { id: siteId } });
  if (!site || site.deletedAt) {
    throw new DomainError("This website is not available.");
  }

  const availability = await checkSubdomainAvailability(input.subdomain);
  const next = normalizeSubdomain(input.subdomain);
  if (next === site.subdomain) {
    return site;
  }
  if (!availability.available) {
    throw new DomainError(availability.message);
  }

  const sitesDomain = process.env.SITES_DOMAIN ?? "localhost";
  const previousHost = siteAddress(site.subdomain, sitesDomain);
  const nextHost = siteAddress(next, sitesDomain);

  const updated = await prisma.$transaction(async (tx) => {
    const changed = await tx.site.update({
      where: { id: siteId },
      data: { subdomain: next, lastEditedAt: new Date() },
    });
    await tx.domain.updateMany({
      where: { siteId, type: "SUBDOMAIN", hostname: previousHost },
      data: { hostname: nextHost },
    });
    return changed;
  });

  await writeActivityLog({
    actorId: user.id,
    action: "site.subdomain_changed",
    targetType: "site",
    targetId: siteId,
    siteId,
    metadata: { from: site.subdomain, to: next },
  });

  return updated;
}

export async function addCustomDomainForUser(input: {
  siteId: string;
  hostname: string;
}) {
  await requireSiteAction(input.siteId, "manageSettings");
  if (!customDomainsEnabled()) {
    throw new DomainError("Custom domains are not available yet.");
  }

  const hostname = input.hostname.trim().toLowerCase();
  if (!hostname || hostname.includes(" ")) {
    throw new DomainError("Enter a domain name you own.");
  }

  throw new DomainError(
    "Custom domain verification is not configured on this environment.",
  );
}
