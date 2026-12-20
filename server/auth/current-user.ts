import { auth, currentUser } from "@clerk/nextjs/server";
import type { SiteRole, User } from "@/generated/prisma/client";
import { prisma } from "@/server/db/prisma";
import { writeActivityLog } from "@/server/services/activity-log";
import { ForbiddenError, UnauthenticatedError } from "@/server/auth/errors";
import { roleAllows, type SiteAction } from "@/server/auth/permissions";

export type CurrentUser = User & {
  isPlatformAdmin: boolean;
  emailVerified: boolean;
};

function displayNameFromClerk(user: {
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  primaryEmailAddress?: { emailAddress: string } | null;
}): string {
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
  return (
    fullName ||
    user.username ||
    user.primaryEmailAddress?.emailAddress ||
    "SmartCMS user"
  );
}

const loggedSessions = new Set<string>();

export async function syncClerkUser(): Promise<CurrentUser | null> {
  const { userId, sessionId } = await auth();
  if (!userId) {
    return null;
  }

  const clerkUser = await currentUser();
  if (!clerkUser) {
    return null;
  }

  const email =
    clerkUser.primaryEmailAddress?.emailAddress ??
    clerkUser.emailAddresses[0]?.emailAddress;
  if (!email) {
    throw new UnauthenticatedError(
      "The signed-in account has no email address.",
    );
  }

  const emailVerified =
    clerkUser.primaryEmailAddress?.verification?.status === "verified";

  const user = await prisma.user.upsert({
    where: { clerkUserId: clerkUser.id },
    update: {
      email,
      displayName: displayNameFromClerk(clerkUser),
    },
    create: {
      clerkUserId: clerkUser.id,
      email,
      displayName: displayNameFromClerk(clerkUser),
    },
    include: { platformRoles: true },
  });

  if (sessionId && !loggedSessions.has(sessionId)) {
    loggedSessions.add(sessionId);
    await logSignIn(user.id);
  }

  return {
    ...user,
    isPlatformAdmin: user.platformRoles.some((role) => role.role === "ADMIN"),
    emailVerified,
  };
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  return syncClerkUser();
}

export async function requireCurrentUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthenticatedError();
  }
  if (user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
    throw new ForbiddenError("This account is suspended.");
  }
  return user;
}

export async function requirePlatformAdmin(): Promise<CurrentUser> {
  const user = await requireCurrentUser();
  if (!user.isPlatformAdmin) {
    throw new ForbiddenError("Platform administrator access is required.");
  }
  return user;
}

export async function requireSiteRole(
  siteId: string,
  allowedRoles: SiteRole[],
): Promise<{ user: CurrentUser; role: SiteRole }> {
  const user = await requireCurrentUser();
  const membership = await prisma.siteMember.findUnique({
    where: {
      siteId_userId: {
        siteId,
        userId: user.id,
      },
    },
  });

  if (!membership || !allowedRoles.includes(membership.role)) {
    throw new ForbiddenError();
  }

  return { user, role: membership.role };
}

export async function requireSiteAction(
  siteId: string,
  action: SiteAction,
): Promise<{ user: CurrentUser; role: SiteRole }> {
  const user = await requireCurrentUser();
  const membership = await prisma.siteMember.findUnique({
    where: {
      siteId_userId: {
        siteId,
        userId: user.id,
      },
    },
  });

  if (!membership || !roleAllows(membership.role, action)) {
    throw new ForbiddenError();
  }

  return { user, role: membership.role };
}

export function hasCompletedConsent(user: User): boolean {
  return Boolean(
    user.termsAcceptedAt &&
    user.ageConfirmedAt &&
    user.termsVersion &&
    user.acceptableUseVersion &&
    user.privacyVersion,
  );
}

export async function logSignIn(userId: string): Promise<void> {
  await writeActivityLog({
    actorId: userId,
    action: "auth.sign_in",
    targetType: "user",
    targetId: userId,
  });
}
