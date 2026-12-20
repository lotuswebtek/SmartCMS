import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/prisma";
import {
  InvitationError,
  acceptInvitationForUser,
  getInvitationPreview,
  inviteCollaboratorForUser,
  listAccessibleSites,
  removeCollaboratorForUser,
  revokeInvitationForUser,
  userHasSiteAccess,
} from "./collaborators";

const suffix = Date.now().toString();

describe("collaborator invitations", () => {
  let ownerId = "";
  let editorId = "";
  let otherId = "";
  let siteId = "";
  let otherSiteId = "";

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        clerkUserId: `user_owner_${suffix}`,
        email: `owner-${suffix}@example.com`,
        displayName: "Owner",
      },
    });
    const editor = await prisma.user.create({
      data: {
        clerkUserId: `user_editor_${suffix}`,
        email: `editor-${suffix}@example.com`,
        displayName: "Editor",
      },
    });
    const other = await prisma.user.create({
      data: {
        clerkUserId: `user_other_${suffix}`,
        email: `other-${suffix}@example.com`,
        displayName: "Other",
      },
    });
    ownerId = owner.id;
    editorId = editor.id;
    otherId = other.id;

    const site = await prisma.site.create({
      data: {
        ownerId,
        name: `Team Site ${suffix}`,
        subdomain: `team-${suffix}`,
        members: { create: { userId: ownerId, role: "OWNER" } },
      },
    });
    const otherSite = await prisma.site.create({
      data: {
        ownerId: otherId,
        name: `Other Site ${suffix}`,
        subdomain: `other-${suffix}`,
        members: { create: { userId: otherId, role: "OWNER" } },
      },
    });
    siteId = site.id;
    otherSiteId = otherSite.id;
  });

  afterAll(async () => {
    await prisma.site.deleteMany({
      where: { id: { in: [siteId, otherSiteId] } },
    });
    await prisma.user.deleteMany({
      where: {
        OR: [
          { id: { in: [ownerId, editorId, otherId] } },
          { email: { startsWith: `limit-${suffix}-` } },
        ],
      },
    });
    await prisma.$disconnect();
  });

  it("lets an invited editor accept and see only that website", async () => {
    const owner = await prisma.user.findUniqueOrThrow({
      where: { id: ownerId },
    });
    const editor = await prisma.user.findUniqueOrThrow({
      where: { id: editorId },
    });

    const { token } = await inviteCollaboratorForUser(owner, {
      siteId,
      email: editor.email,
      role: "EDITOR",
    });

    await acceptInvitationForUser(editor, token);

    const visible = await listAccessibleSites(editorId);
    expect(visible.map((row) => row.siteId)).toEqual([siteId]);
    expect(visible[0]?.role).toBe("EDITOR");
    expect(await userHasSiteAccess(editorId, siteId)).toBe(true);
    expect(await userHasSiteAccess(editorId, otherSiteId)).toBe(false);
  });

  it("blocks the next request after a collaborator is removed", async () => {
    const owner = await prisma.user.findUniqueOrThrow({
      where: { id: ownerId },
    });
    const membership = await prisma.siteMember.findUniqueOrThrow({
      where: { siteId_userId: { siteId, userId: editorId } },
    });

    expect(await userHasSiteAccess(editorId, siteId)).toBe(true);
    await removeCollaboratorForUser(owner, {
      siteId,
      memberId: membership.id,
    });
    expect(await userHasSiteAccess(editorId, siteId)).toBe(false);
  });

  it("rejects expired and revoked invitations with a clear message", async () => {
    const owner = await prisma.user.findUniqueOrThrow({
      where: { id: ownerId },
    });
    const editor = await prisma.user.findUniqueOrThrow({
      where: { id: editorId },
    });

    const expired = await inviteCollaboratorForUser(owner, {
      siteId,
      email: editor.email,
      role: "VIEWER",
    });
    await prisma.invitation.update({
      where: { id: expired.invitation.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(getInvitationPreview(expired.token)).rejects.toThrow(
      "This invitation has expired.",
    );

    const revoked = await inviteCollaboratorForUser(owner, {
      siteId,
      email: editor.email,
      role: "DESIGNER",
    });
    await revokeInvitationForUser(owner, {
      siteId,
      invitationId: revoked.invitation.id,
    });
    await expect(
      acceptInvitationForUser(editor, revoked.token),
    ).rejects.toThrow("This invitation has been revoked.");
  });

  it("refuses a fourth collaborator", async () => {
    const owner = await prisma.user.findUniqueOrThrow({
      where: { id: ownerId },
    });

    for (const index of [1, 2, 3]) {
      const user = await prisma.user.create({
        data: {
          clerkUserId: `user_limit_${suffix}_${index}`,
          email: `limit-${suffix}-${index}@example.com`,
          displayName: `Limit ${index}`,
        },
      });
      const invite = await inviteCollaboratorForUser(owner, {
        siteId,
        email: user.email,
        role: "VIEWER",
      });
      await acceptInvitationForUser(user, invite.token);
    }

    await expect(
      inviteCollaboratorForUser(owner, {
        siteId,
        email: `limit-${suffix}-4@example.com`,
        role: "EDITOR",
      }),
    ).rejects.toBeInstanceOf(InvitationError);

    await expect(
      inviteCollaboratorForUser(owner, {
        siteId,
        email: `limit-${suffix}-4@example.com`,
        role: "EDITOR",
      }),
    ).rejects.toThrow("maximum of 3 collaborators");
  });
});
