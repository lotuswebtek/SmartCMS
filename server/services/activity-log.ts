import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/prisma";

export async function writeActivityLog(input: {
  actorId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  siteId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await prisma.activityLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      siteId: input.siteId ?? null,
      metadata: input.metadata as Prisma.InputJsonValue | undefined,
    },
  });
}
