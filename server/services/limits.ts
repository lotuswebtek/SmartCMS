import { prisma } from "@/server/db/prisma";

export type AccountLimits = {
  websitesPerAccount: number;
  pagesPerWebsite: number;
  postsPerWebsite: number;
  storageBytesPerAccount: number;
  maxImageBytes: number;
  collaboratorsPerWebsite: number;
  revisionsPerPage: number;
};

const FALLBACK_LIMITS: AccountLimits = {
  websitesPerAccount: 2,
  pagesPerWebsite: 30,
  postsPerWebsite: 100,
  storageBytesPerAccount: 104857600,
  maxImageBytes: 5242880,
  collaboratorsPerWebsite: 3,
  revisionsPerPage: 10,
};

export class LimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LimitError";
  }
}

export async function getLimitsForUser(userId: string): Promise<AccountLimits> {
  const override = await prisma.usageLimit.findUnique({ where: { userId } });
  if (override) {
    return {
      websitesPerAccount: override.websitesPerAccount,
      pagesPerWebsite: override.pagesPerWebsite,
      postsPerWebsite: override.postsPerWebsite,
      storageBytesPerAccount: override.storageBytesPerAccount,
      maxImageBytes: override.maxImageBytes,
      collaboratorsPerWebsite: override.collaboratorsPerWebsite,
      revisionsPerPage: override.revisionsPerPage,
    };
  }
  return getDefaultLimits();
}

export async function getDefaultLimits(): Promise<AccountLimits> {
  const defaults = await prisma.usageLimit.findFirst({
    where: { userId: null },
  });
  if (!defaults) {
    return FALLBACK_LIMITS;
  }
  return {
    websitesPerAccount: defaults.websitesPerAccount,
    pagesPerWebsite: defaults.pagesPerWebsite,
    postsPerWebsite: defaults.postsPerWebsite,
    storageBytesPerAccount: defaults.storageBytesPerAccount,
    maxImageBytes: defaults.maxImageBytes,
    collaboratorsPerWebsite: defaults.collaboratorsPerWebsite,
    revisionsPerPage: defaults.revisionsPerPage,
  };
}

export async function saveDefaultLimits(
  limits: AccountLimits,
): Promise<AccountLimits> {
  const existing = await prisma.usageLimit.findFirst({
    where: { userId: null },
  });
  if (existing) {
    await prisma.usageLimit.update({
      where: { id: existing.id },
      data: limits,
    });
  } else {
    await prisma.usageLimit.create({
      data: { userId: null, ...limits },
    });
  }
  return getDefaultLimits();
}

export async function saveUserLimitOverride(
  userId: string,
  limits: AccountLimits,
): Promise<AccountLimits> {
  await prisma.usageLimit.upsert({
    where: { userId },
    update: limits,
    create: { userId, ...limits },
  });
  return getLimitsForUser(userId);
}
