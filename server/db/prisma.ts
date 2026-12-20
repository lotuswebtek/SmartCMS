import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "@/lib/env";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function isNeonUrl(connectionString: string): boolean {
  return connectionString.includes("neon.tech");
}

function createPrismaClient(): PrismaClient {
  const env = getEnv();

  if (isNeonUrl(env.DATABASE_URL)) {
    const adapter = new PrismaNeon({ connectionString: env.DATABASE_URL });
    return new PrismaClient({
      adapter,
      log: process.env.PRISMA_LOG_QUERIES === "1" ? ["query"] : undefined,
    });
  }

  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
  return new PrismaClient({
    adapter,
    log: process.env.PRISMA_LOG_QUERIES === "1" ? ["query"] : undefined,
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
