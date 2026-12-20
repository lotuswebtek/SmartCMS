import { describe, expect, it } from "vitest";
import {
  SITE_PERMISSION_MATRIX,
  roleAllows,
  rolesForAction,
  type SiteAction,
} from "./permissions";
import type { SiteRole } from "@/generated/prisma/client";

const roles: SiteRole[] = ["OWNER", "EDITOR", "DESIGNER", "VIEWER"];
const actions: SiteAction[] = [
  "view",
  "edit",
  "design",
  "publish",
  "manageTeam",
  "manageSettings",
  "deleteSite",
];

describe("site permission matrix", () => {
  it.each(roles)("covers every action for %s", (role) => {
    for (const action of actions) {
      expect(roleAllows(role, action)).toBe(
        SITE_PERMISSION_MATRIX[role][action],
      );
    }
  });

  it("gives the owner full control", () => {
    for (const action of actions) {
      expect(roleAllows("OWNER", action)).toBe(true);
    }
  });

  it("lets an editor edit and publish, but not design or manage the team", () => {
    expect(roleAllows("EDITOR", "view")).toBe(true);
    expect(roleAllows("EDITOR", "edit")).toBe(true);
    expect(roleAllows("EDITOR", "publish")).toBe(true);
    expect(roleAllows("EDITOR", "design")).toBe(false);
    expect(roleAllows("EDITOR", "manageTeam")).toBe(false);
    expect(roleAllows("EDITOR", "manageSettings")).toBe(false);
    expect(roleAllows("EDITOR", "deleteSite")).toBe(false);
  });

  it("lets a designer change design only", () => {
    expect(roleAllows("DESIGNER", "view")).toBe(true);
    expect(roleAllows("DESIGNER", "design")).toBe(true);
    expect(roleAllows("DESIGNER", "edit")).toBe(false);
    expect(roleAllows("DESIGNER", "publish")).toBe(false);
    expect(roleAllows("DESIGNER", "manageTeam")).toBe(false);
    expect(roleAllows("DESIGNER", "deleteSite")).toBe(false);
  });

  it("lets a viewer only view", () => {
    expect(roleAllows("VIEWER", "view")).toBe(true);
    expect(roleAllows("VIEWER", "edit")).toBe(false);
    expect(roleAllows("VIEWER", "design")).toBe(false);
    expect(roleAllows("VIEWER", "publish")).toBe(false);
    expect(roleAllows("VIEWER", "manageTeam")).toBe(false);
    expect(roleAllows("VIEWER", "deleteSite")).toBe(false);
  });

  it("lists every role that may publish", () => {
    expect(rolesForAction("publish").sort()).toEqual(["EDITOR", "OWNER"]);
  });
});
