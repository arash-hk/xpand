// Data Access Layer for the signed-in user. Every page and Server Action authorizes through here.
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { cookies } from "next/headers";
import { getSessionUserId } from "@/lib/session";

/** Cookie holding the branch a super admin is looking at ("" or missing = all branches). */
export const VIEW_BRANCH_COOKIE = "xp_branch";

export type CurrentUser = {
  id: string;
  role: Role;
  branchId: string | null;
  companyId: string | null;
  firstName: string;
  lastName: string;
  mobile: string;
  /** Super admin only: the branch picked in the sidebar switcher, or null for "all branches". */
  viewBranchId: string | null;
};

export const ADMIN_ROLES: Role[] = ["BRANCH_ADMIN", "SUPER_ADMIN"];
export const MEMBER_ROLES: Role[] = ["MEMBER", "COMPANY_ADMIN"];

/** The signed-in, active user, or null. Cached for the duration of one request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const id = await getSessionUserId();
  if (!id) return null;
  const u = await db.user.findUnique({
    where: { id },
    select: { id: true, role: true, branchId: true, companyId: true, firstName: true, lastName: true, mobile: true, active: true },
  });
  if (!u || !u.active) return null;
  let viewBranchId: string | null = null;
  if (u.role === "SUPER_ADMIN") {
    const picked = (await cookies()).get(VIEW_BRANCH_COOKIE)?.value;
    if (picked && (await db.branch.findUnique({ where: { id: picked }, select: { id: true } }))) viewBranchId = picked;
  }
  return { id: u.id, role: u.role, branchId: u.branchId, companyId: u.companyId, firstName: u.firstName, lastName: u.lastName, mobile: u.mobile, viewBranchId };
});

export const homeFor = (role: Role) => (ADMIN_ROLES.includes(role) ? "/admin" : "/panel");

/** Redirects to /login when signed out, or to the user's own home when the role is not allowed. */
export async function requireRole(roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}

export const requireAdmin = () => requireRole(ADMIN_ROLES);
export const requireMember = () => requireRole(MEMBER_ROLES);

/**
 * Prisma `where` for branch data: a branch admin sees only their own branch; a super admin sees
 * the branch picked in the switcher, or every branch when "all branches" is selected.
 */
export function branchScope(user: CurrentUser): { branchId?: string } {
  if (user.role === "SUPER_ADMIN") return user.viewBranchId ? { branchId: user.viewBranchId } : {};
  return { branchId: user.branchId ?? "__none__" };
}

export const requireSuperAdmin = () => requireRole(["SUPER_ADMIN"]);

/** Branch to write new records into: the admin's own; for a super admin, the switcher's branch or the one picked in the form. */
export async function resolveBranchId(user: CurrentUser, picked: string | null): Promise<string | null> {
  if (user.role !== "SUPER_ADMIN") return user.branchId;
  if (user.viewBranchId) return user.viewBranchId;
  if (picked && (await db.branch.findUnique({ where: { id: picked }, select: { id: true } }))) return picked;
  const only = await db.branch.findMany({ select: { id: true }, take: 2 });
  return only.length === 1 ? only[0].id : null;
}

/** Roles an admin may list, create and edit as people records. */
export const editableRoles = (role: Role): Role[] =>
  role === "SUPER_ADMIN" ? ["MEMBER", "COMPANY_ADMIN", "BRANCH_ADMIN"] : ["MEMBER", "COMPANY_ADMIN"];
