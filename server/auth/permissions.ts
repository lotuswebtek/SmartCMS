import type { SiteRole } from "@/generated/prisma/client";

export type SiteAction =
  | "view"
  | "edit"
  | "design"
  | "publish"
  | "manageTeam"
  | "manageSettings"
  | "deleteSite";

export const SITE_PERMISSION_MATRIX: Record<
  SiteRole,
  Record<SiteAction, boolean>
> = {
  OWNER: {
    view: true,
    edit: true,
    design: true,
    publish: true,
    manageTeam: true,
    manageSettings: true,
    deleteSite: true,
  },
  EDITOR: {
    view: true,
    edit: true,
    design: false,
    publish: true,
    manageTeam: false,
    manageSettings: false,
    deleteSite: false,
  },
  DESIGNER: {
    view: true,
    edit: false,
    design: true,
    publish: false,
    manageTeam: false,
    manageSettings: false,
    deleteSite: false,
  },
  VIEWER: {
    view: true,
    edit: false,
    design: false,
    publish: false,
    manageTeam: false,
    manageSettings: false,
    deleteSite: false,
  },
};

export function roleAllows(role: SiteRole, action: SiteAction): boolean {
  return SITE_PERMISSION_MATRIX[role][action];
}

export function rolesForAction(action: SiteAction): SiteRole[] {
  return (Object.keys(SITE_PERMISSION_MATRIX) as SiteRole[]).filter((role) =>
    roleAllows(role, action),
  );
}
