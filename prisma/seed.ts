import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: [".env.local", ".env"] });

const reservedNames = [
  ["www", "Reserved platform hostname"],
  ["app", "Reserved dashboard hostname"],
  ["admin", "Reserved administration hostname"],
  ["api", "Reserved API hostname"],
  ["support", "Reserved support hostname"],
  ["mail", "Reserved mail hostname"],
  ["help", "Reserved help hostname"],
  ["blog", "Reserved blog hostname"],
  ["status", "Reserved status hostname"],
  ["smartcms", "Reserved product name"],
  ["dashboard", "Reserved dashboard hostname"],
  ["cdn", "Reserved infrastructure hostname"],
  ["static", "Reserved infrastructure hostname"],
  ["assets", "Reserved infrastructure hostname"],
] as const;

function createClient(): PrismaClient {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DIRECT_URL or DATABASE_URL is required to seed the database.",
    );
  }

  if (connectionString.includes("neon.tech")) {
    return new PrismaClient({
      adapter: new PrismaNeon({ connectionString }),
    });
  }

  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
}

async function main() {
  const prisma = createClient();

  for (const [name, reason] of reservedNames) {
    await prisma.reservedName.upsert({
      where: { name },
      update: { reason },
      create: { name, reason },
    });
  }

  const existingDefault = await prisma.usageLimit.findFirst({
    where: { userId: null },
  });

  if (!existingDefault) {
    await prisma.usageLimit.create({
      data: {
        userId: null,
        websitesPerAccount: 2,
        pagesPerWebsite: 30,
        postsPerWebsite: 100,
        storageBytesPerAccount: 104857600,
        maxImageBytes: 5242880,
        collaboratorsPerWebsite: 3,
        revisionsPerPage: 10,
      },
    });
  }

  const clerkUserId =
    process.env.PLATFORM_ADMIN_CLERK_USER_ID ?? "user_local_platform_admin";
  const email = process.env.PLATFORM_ADMIN_EMAIL ?? "admin@localhost.smartcms";
  const displayName =
    process.env.PLATFORM_ADMIN_DISPLAY_NAME ?? "Platform Admin";

  const admin = await prisma.user.upsert({
    where: { clerkUserId },
    update: { email, displayName, status: "ACTIVE" },
    create: {
      clerkUserId,
      email,
      displayName,
      status: "ACTIVE",
    },
  });

  await prisma.platformRole.upsert({
    where: {
      userId_role: {
        userId: admin.id,
        role: "ADMIN",
      },
    },
    update: {},
    create: {
      userId: admin.id,
      role: "ADMIN",
    },
  });

  const { ensureBuiltInTemplates } =
    await import("../src/server/services/templates");
  await ensureBuiltInTemplates();

  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
