import type {
  Invitation,
  Site,
  SiteMember,
  SiteRole,
  User,
} from "@/generated/prisma/client";
import {
  COLLABORATOR_ROLES,
  appOrigin,
  createInvitationToken,
  hashInvitationToken,
  invitationExpiresAt,
  normalizeEmail,
  type CollaboratorRole,
} from "@/lib/invitations";
import {
  requireCurrentUser,
  requireSiteAction,
  requireSiteRole,
  type CurrentUser,
} from "@/server/auth/current-user";
import { ForbiddenError } from "@/server/auth/errors";
import { prisma } from "@/server/db/prisma";
import { requireSiteId, withSiteId } from "@/server/db/site-scope";
import { sendTransactionalEmail } from "@/server/services/email";
import { writeActivityLog } from "@/server/services/activity-log";

export class InvitationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvitationError";
  }
}

const VIEW_ROLES: SiteRole[] = ["OWNER", "EDITOR", "DESIGNER", "VIEWER"];

export type TeamMember = SiteMember & {
  user: Pick<User, "id" | "email" | "displayName">;
};

export type TeamSnapshot = {
  site: Site;
  members: TeamMember[];
  invitations: Invitation[];
  collaboratorLimit: number;
  collaboratorCount: number;
};

function isCollaboratorRole(role: string): role is CollaboratorRole {
  return COLLABORATOR_ROLES.includes(role as CollaboratorRole);
}

async function expireStaleInvitations(siteId: string): Promise<void> {
  await prisma.invitation.updateMany({
    where: {
      ...withSiteId(siteId),
      status: "PENDING",
      expiresAt: { lte: new Date() },
    },
    data: { status: "EXPIRED" },
  });
}

export async function getCollaboratorLimit(ownerId: string): Promise<number> {
  const { getLimitsForUser } = await import("@/server/services/limits");
  return (await getLimitsForUser(ownerId)).collaboratorsPerWebsite;
}

export async function countCollaboratorSlots(siteId: string): Promise<number> {
  const scopedSiteId = requireSiteId(siteId);
  const [members, invitations] = await Promise.all([
    prisma.siteMember.count({
      where: {
        siteId: scopedSiteId,
        role: { not: "OWNER" },
      },
    }),
    prisma.invitation.count({
      where: {
        siteId: scopedSiteId,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
    }),
  ]);

  return members + invitations;
}

export async function listAccessibleSites(userId: string) {
  return prisma.siteMember.findMany({
    where: { userId },
    include: { site: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function getSiteForMember(siteId: string) {
  const { user, role } = await requireSiteRole(siteId, VIEW_ROLES);
  const site = await prisma.site.findUnique({
    where: { id: requireSiteId(siteId) },
  });

  if (!site || site.deletedAt) {
    throw new ForbiddenError("This website is not available.");
  }

  return { user, role, site };
}

export async function getTeamSnapshot(siteId: string): Promise<TeamSnapshot> {
  await requireSiteAction(siteId, "manageTeam");
  const scopedSiteId = requireSiteId(siteId);
  await expireStaleInvitations(scopedSiteId);

  const site = await prisma.site.findUnique({
    where: { id: scopedSiteId },
  });
  if (!site || site.deletedAt) {
    throw new ForbiddenError("This website is not available.");
  }

  const [members, invitations, collaboratorLimit, collaboratorCount] =
    await Promise.all([
      prisma.siteMember.findMany({
        where: withSiteId(scopedSiteId),
        include: {
          user: { select: { id: true, email: true, displayName: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.invitation.findMany({
        where: {
          ...withSiteId(scopedSiteId),
          status: "PENDING",
        },
        orderBy: { createdAt: "desc" },
      }),
      getCollaboratorLimit(site.ownerId),
      countCollaboratorSlots(scopedSiteId),
    ]);

  return {
    site,
    members,
    invitations,
    collaboratorLimit,
    collaboratorCount,
  };
}

export async function inviteCollaboratorForUser(
  user: Pick<CurrentUser, "id" | "email" | "displayName">,
  input: { siteId: string; email: string; role: string },
): Promise<{ invitation: Invitation; token: string }> {
  const siteId = requireSiteId(input.siteId);
  const email = normalizeEmail(input.email);

  if (!email || !email.includes("@")) {
    throw new InvitationError("Enter a valid email address.");
  }
  if (!isCollaboratorRole(input.role)) {
    throw new InvitationError("Choose Editor, Designer, or Viewer.");
  }
  if (email === normalizeEmail(user.email)) {
    throw new InvitationError("You cannot invite yourself.");
  }

  await expireStaleInvitations(siteId);

  const site = await prisma.site.findUnique({ where: { id: siteId } });
  if (!site || site.deletedAt) {
    throw new ForbiddenError("This website is not available.");
  }

  const existingMember = await prisma.siteMember.findFirst({
    where: {
      siteId,
      user: { email: { equals: email, mode: "insensitive" } },
    },
  });
  if (existingMember) {
    throw new InvitationError("That person is already on this website.");
  }

  const pending = await prisma.invitation.findFirst({
    where: { siteId, email, status: "PENDING" },
  });
  if (pending) {
    throw new InvitationError(
      "An invitation is already pending for that email. Revoke it before sending another.",
    );
  }

  const limit = await getCollaboratorLimit(site.ownerId);
  const used = await countCollaboratorSlots(siteId);
  if (used >= limit) {
    throw new InvitationError(
      `This website already has the maximum of ${limit} collaborators.`,
    );
  }

  const token = createInvitationToken();
  const invitation = await prisma.invitation.create({
    data: {
      siteId,
      email,
      role: input.role,
      tokenHash: hashInvitationToken(token),
      expiresAt: invitationExpiresAt(),
      invitedById: user.id,
    },
  });

  const acceptUrl = `${appOrigin()}/invitations/accept?token=${token}`;
  await sendTransactionalEmail({
    to: email,
    subject: `You are invited to ${site.name} on SmartCMS`,
    text: [
      `${user.displayName} invited you to collaborate on ${site.name} as ${input.role.toLowerCase()}.`,
      `Accept the invitation: ${acceptUrl}`,
      "This invitation expires in 7 days and can be used only once.",
    ].join("\n"),
  });

  await writeActivityLog({
    actorId: user.id,
    action: "team.invitation_sent",
    targetType: "invitation",
    targetId: invitation.id,
    siteId,
    metadata: { email, role: input.role },
  });

  return { invitation, token };
}

export async function inviteCollaborator(input: {
  siteId: string;
  email: string;
  role: string;
}): Promise<{ invitation: Invitation; token: string }> {
  const { user } = await requireSiteAction(input.siteId, "manageTeam");
  return inviteCollaboratorForUser(user, input);
}

async function loadInvitationByToken(token: string) {
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashInvitationToken(token) },
    include: { site: true },
  });

  if (!invitation) {
    throw new InvitationError("This invitation link is invalid.");
  }

  if (invitation.status === "PENDING" && invitation.expiresAt <= new Date()) {
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: "EXPIRED" },
    });
    throw new InvitationError("This invitation has expired.");
  }

  if (invitation.status === "EXPIRED") {
    throw new InvitationError("This invitation has expired.");
  }
  if (invitation.status === "REVOKED") {
    throw new InvitationError("This invitation has been revoked.");
  }
  if (invitation.status === "ACCEPTED") {
    throw new InvitationError("This invitation has already been used.");
  }

  return invitation;
}

export async function getInvitationPreview(token: string) {
  const invitation = await loadInvitationByToken(token);
  return {
    email: invitation.email,
    role: invitation.role,
    siteName: invitation.site.name,
    expiresAt: invitation.expiresAt,
  };
}

export async function acceptInvitationForUser(
  user: Pick<CurrentUser, "id" | "email">,
  token: string,
): Promise<Site> {
  const invitation = await loadInvitationByToken(token);

  if (normalizeEmail(user.email) !== invitation.email) {
    throw new InvitationError(
      "This invitation was sent to a different email address.",
    );
  }

  const existing = await prisma.siteMember.findUnique({
    where: {
      siteId_userId: {
        siteId: invitation.siteId,
        userId: user.id,
      },
    },
  });
  if (existing) {
    throw new InvitationError("You already have access to this website.");
  }

  const limit = await getCollaboratorLimit(invitation.site.ownerId);
  const used = await countCollaboratorSlots(invitation.siteId);
  if (used > limit) {
    throw new InvitationError(
      `This website already has the maximum of ${limit} collaborators.`,
    );
  }

  const site = await prisma.$transaction(async (tx) => {
    const updated = await tx.invitation.updateMany({
      where: { id: invitation.id, status: "PENDING" },
      data: { status: "ACCEPTED" },
    });
    if (updated.count !== 1) {
      throw new InvitationError("This invitation has already been used.");
    }

    await tx.siteMember.create({
      data: {
        siteId: invitation.siteId,
        userId: user.id,
        role: invitation.role,
      },
    });

    return invitation.site;
  });

  await writeActivityLog({
    actorId: user.id,
    action: "team.invitation_accepted",
    targetType: "invitation",
    targetId: invitation.id,
    siteId: invitation.siteId,
    metadata: { role: invitation.role },
  });

  return site;
}

export async function acceptInvitation(token: string): Promise<Site> {
  const user = await requireCurrentUser();
  return acceptInvitationForUser(user, token);
}

export async function changeCollaboratorRoleForUser(
  user: Pick<CurrentUser, "id">,
  input: { siteId: string; memberId: string; role: string },
): Promise<void> {
  const siteId = requireSiteId(input.siteId);

  if (!isCollaboratorRole(input.role)) {
    throw new InvitationError("Choose Editor, Designer, or Viewer.");
  }

  const member = await prisma.siteMember.findFirst({
    where: { id: input.memberId, siteId },
  });
  if (!member) {
    throw new InvitationError("That collaborator is not on this website.");
  }
  if (member.role === "OWNER") {
    throw new InvitationError("Transfer ownership to change the owner.");
  }

  await prisma.siteMember.update({
    where: { id: member.id },
    data: { role: input.role },
  });

  await writeActivityLog({
    actorId: user.id,
    action: "team.role_changed",
    targetType: "site_member",
    targetId: member.id,
    siteId,
    metadata: { from: member.role, to: input.role },
  });
}

export async function changeCollaboratorRole(input: {
  siteId: string;
  memberId: string;
  role: string;
}): Promise<void> {
  const { user } = await requireSiteAction(input.siteId, "manageTeam");
  await changeCollaboratorRoleForUser(user, input);
}

export async function removeCollaboratorForUser(
  user: Pick<CurrentUser, "id">,
  input: { siteId: string; memberId: string },
): Promise<void> {
  const siteId = requireSiteId(input.siteId);

  const member = await prisma.siteMember.findFirst({
    where: { id: input.memberId, siteId },
  });
  if (!member) {
    throw new InvitationError("That collaborator is not on this website.");
  }
  if (member.role === "OWNER") {
    throw new InvitationError("The owner cannot be removed.");
  }

  await prisma.siteMember.delete({ where: { id: member.id } });

  await writeActivityLog({
    actorId: user.id,
    action: "team.member_removed",
    targetType: "site_member",
    targetId: member.id,
    siteId,
    metadata: { userId: member.userId, role: member.role },
  });
}

export async function removeCollaborator(input: {
  siteId: string;
  memberId: string;
}): Promise<void> {
  const { user } = await requireSiteAction(input.siteId, "manageTeam");
  await removeCollaboratorForUser(user, input);
}

export async function revokeInvitationForUser(
  user: Pick<CurrentUser, "id">,
  input: { siteId: string; invitationId: string },
): Promise<void> {
  const siteId = requireSiteId(input.siteId);

  const invitation = await prisma.invitation.findFirst({
    where: { id: input.invitationId, siteId },
  });
  if (!invitation || invitation.status !== "PENDING") {
    throw new InvitationError("That invitation is no longer pending.");
  }

  await prisma.invitation.update({
    where: { id: invitation.id },
    data: { status: "REVOKED" },
  });

  await writeActivityLog({
    actorId: user.id,
    action: "team.invitation_revoked",
    targetType: "invitation",
    targetId: invitation.id,
    siteId,
    metadata: { email: invitation.email },
  });
}

export async function revokeInvitation(input: {
  siteId: string;
  invitationId: string;
}): Promise<void> {
  const { user } = await requireSiteAction(input.siteId, "manageTeam");
  await revokeInvitationForUser(user, input);
}

export async function transferOwnershipForUser(
  user: Pick<CurrentUser, "id">,
  input: { siteId: string; memberId: string; confirmation: string },
): Promise<void> {
  const siteId = requireSiteId(input.siteId);

  const site = await prisma.site.findUnique({ where: { id: siteId } });
  if (!site || site.deletedAt) {
    throw new ForbiddenError("This website is not available.");
  }
  if (input.confirmation.trim() !== site.name) {
    throw new InvitationError(
      "Type the website name to confirm the ownership transfer.",
    );
  }

  const nextOwner = await prisma.siteMember.findFirst({
    where: { id: input.memberId, siteId },
  });
  if (!nextOwner || nextOwner.role === "OWNER") {
    throw new InvitationError(
      "Choose an existing collaborator as the new owner.",
    );
  }

  const currentOwner = await prisma.siteMember.findUnique({
    where: {
      siteId_userId: {
        siteId,
        userId: user.id,
      },
    },
  });
  if (!currentOwner || currentOwner.role !== "OWNER") {
    throw new ForbiddenError();
  }

  await prisma.$transaction([
    prisma.site.update({
      where: { id: siteId },
      data: { ownerId: nextOwner.userId },
    }),
    prisma.siteMember.update({
      where: { id: nextOwner.id },
      data: { role: "OWNER" },
    }),
    prisma.siteMember.update({
      where: { id: currentOwner.id },
      data: { role: "EDITOR" },
    }),
  ]);

  await writeActivityLog({
    actorId: user.id,
    action: "team.ownership_transferred",
    targetType: "site",
    targetId: siteId,
    siteId,
    metadata: { fromUserId: user.id, toUserId: nextOwner.userId },
  });
}

export async function transferOwnership(input: {
  siteId: string;
  memberId: string;
  confirmation: string;
}): Promise<void> {
  const { user } = await requireSiteAction(input.siteId, "manageTeam");
  await transferOwnershipForUser(user, input);
}

export async function userHasSiteAccess(
  userId: string,
  siteId: string,
): Promise<boolean> {
  const membership = await prisma.siteMember.findUnique({
    where: {
      siteId_userId: {
        siteId: requireSiteId(siteId),
        userId,
      },
    },
  });
  return Boolean(membership);
}
