/*
 * App permissions. Pure module, used by the Worker, the web app and tests.
 *
 * An app declares each permission with a label and the company roles that have it by default.
 * A company owner or admin can change the roles in Company settings. Some rules never change:
 *   - The company owner always has every permission.
 *   - Roles in `locked` always have the permission.
 *   - Viewers never get a permission unless the app sets `viewers: true`. Set it only for permissions that read.
 *   - Guests never get a permission unless the app sets `guests: true`. Guests see only what someone shares with them.
 */
import { COMPANY_ROLES, type CompanyRole } from "./types.ts";
import type { PaidPlan, PlanId } from "./plans.ts";

export interface PermissionDef {
  /** A short label for Company settings, such as "Create projects". */
  label: string;
  /** One sentence that says what the permission allows. */
  description?: string;
  /** The roles that have the permission when the company has not changed it. */
  roles: CompanyRole[];
  /** Roles that always have the permission. The owner is always one of them. */
  locked?: CompanyRole[];
  /** True when guests may get the permission. Use it only for actions that are safe for people outside the company. */
  guests?: boolean;
  /**
   * True for a permission that only reads, or that only copies to another company. Viewers then have it by default,
   * and a company can take it away. Missing: viewers can never get it, so an app is closed to them until it opts in.
   */
  viewers?: boolean;
}

/** Permission ids look like "<app id>.<action>", such as "projects.create". */
export const PERMISSION_ID = /^[a-z][a-z0-9-]{1,30}\.[a-z][a-z0-9.-]{0,60}$/;

/** The app that owns a permission. */
export const permissionApp = (permission: string): string => permission.slice(0, permission.indexOf("."));

/** The roles that cannot lose this permission. */
export function lockedRoles(def: PermissionDef): CompanyRole[] {
  const locked = new Set<CompanyRole>(["owner", ...(def.locked ?? [])]);
  return COMPANY_ROLES.filter((r) => locked.has(r));
}

/** The roles that may have this permission at all. */
export function allowedRoles(def: PermissionDef): CompanyRole[] {
  return COMPANY_ROLES.filter((r) => (r !== "guest" || def.guests) && (r !== "viewer" || def.viewers));
}

/** The roles that have the permission in one company: the company's choice, or the app's default, with the fixed rules applied. */
export function rolesWithPermission(def: PermissionDef, chosen?: readonly string[] | null): CompanyRole[] {
  const set = new Set<string>(chosen ?? (def.viewers ? [...def.roles, "viewer"] : def.roles));
  for (const r of lockedRoles(def)) set.add(r);
  const allowed = allowedRoles(def);
  return allowed.filter((r) => set.has(r));
}

/** Checks the roles that a company chose for a permission. Returns an error message, or null when they are fine. */
export function permissionRolesProblem(def: PermissionDef, roles: unknown): string | null {
  if (!Array.isArray(roles) || roles.some((r) => typeof r !== "string" || !(COMPANY_ROLES as readonly string[]).includes(r)))
    return `Roles for "${def.label}" must be a list of owner, admin, member, viewer or guest.`;
  if (roles.includes("guest") && !def.guests) return `Guests cannot get "${def.label}". Guests see only what someone shares with them.`;
  if (roles.includes("viewer") && !def.viewers) return `Viewers cannot get "${def.label}". Viewers can look, but not change anything.`;
  return null;
}

/** What one person can do in their current company. GET /api/companies/:id/access */
export interface CompanyAccess {
  role: CompanyRole;
  /** The company's plan. */
  plan: PlanId;
  /** Apps that are off in this company. Apps that are not listed are on. Locked apps are also off. */
  disabledApps: string[];
  /** Apps that need a plan the company does not have. */
  lockedApps: string[];
  /** Apps that a super admin turned off for this company. They are also off. */
  blockedApps: string[];
  /**
   * Apps that are on but hold nothing for this person's role. The web app hides them.
   * Only a viewer has these: apps that declare permissions and open none of them to viewers.
   */
  hiddenApps: string[];
  /** The permissions this person has in this company. */
  permissions: string[];
  /** Set while the company's partner is paused (docs/partners.md): the partner's name. Every app is off. */
  pausedBy?: string | null;
}

/** One app in Company settings. GET /api/companies/:id/apps */
export interface CompanyAppSettings {
  id: string;
  name: string;
  enabled: boolean;
  enabledByDefault: boolean;
  /** True when a super admin turned the app off for the whole site. A company cannot turn it on. */
  siteOff: boolean;
  /** True when a super admin turned the app off for this company only. A company cannot turn it on. */
  blocked: boolean;
  /** The plan the app needs, or null when it is free. */
  plan: PaidPlan | null;
  /** True when the company does not have that plan. A locked app is off, and a company cannot turn it on. */
  locked: boolean;
  /** True when the company does not have that plan, but a super admin granted the app to one of its owners. */
  granted: boolean;
  permissions: Array<PermissionDef & { id: string; current: CompanyRole[]; locked: CompanyRole[]; allowed: CompanyRole[] }>;
}
