import type { Env } from "./env";
import { HttpError } from "./util";
import { companyRole } from "./data";
import { getApps } from "./apps";
import { siteState } from "./site-state";
import { partnerLink } from "./partner-link";
import { companyPlan, grantCeiling, ownerGrants } from "./plans";
import { COMPANY_ROLES, limitedToWorkspaces, type AppScope, type CompanyRole } from "../shared/types";
import { PLANS, fallbackCovers, planIncludes, type PaidPlan, type PlanId } from "../shared/plans";
import { permissionApp, rolesWithPermission, type CompanyAccess, type PermissionDef } from "../shared/permissions";

/*
 * Apps per company, and app permissions.
 *
 * The catalog lists every installed app, also apps that have only web code.
 * A super admin can turn an app off for the whole site, or for one company (company_app_blocks).
 * A company's owners and admins can turn an app off for their own company.
 * An app that needs a plan, such as Docs with Director, is locked in a company without that plan,
 * unless a super admin granted the app to an owner of the company (app_grants).
 * A locked app is off: its routes, share links and live rooms stop, and its data stays.
 * While a super admin has a partner paused (docs/partners.md), every app is off in the partner's company and in its
 * client companies. Their data stays.
 * Permissions come from each server app's `permissions`.
 */

export interface AppInfo {
  id: string;
  name: string;
  /** False for apps that a company must turn on first. */
  enabledByDefault: boolean;
  /** The plan the app needs, such as "director". Missing: the app is free. From "plan" in the app's package.json. */
  plan?: PaidPlan;
  /** "workspace" when the app keeps its rows per workspace. Missing or "company": company-wide. From "scope" in package.json. */
  scope?: AppScope;
  /** "own" when a company member sees only the items they made or are part of. Missing: members see all items they have a role for. From "access" in package.json. */
  access?: "all" | "own";
  /** The day this version of a paid app was released, as YYYY-MM-DD. Used for the license fallback. See fallbackCovers(). */
  released?: string;
  /** The app's version, from its package.json. */
  version?: string;
  /** False for an app that was installed with --trust, because nobody reviewed its code. See docs/security.md. */
  reviewed?: boolean;
}

let catalog: AppInfo[] = [];

export function setCatalog(apps: AppInfo[]): void {
  catalog = apps;
}

/** Every installed app, in install order. */
export const getCatalog = (): readonly AppInfo[] => catalog;

/** The declaration of a permission, or undefined when no app declares it. */
export function permissionDef(permission: string): (PermissionDef & { appId: string }) | undefined {
  const app = getApps().find((a) => a.id === permissionApp(permission));
  const def = app?.permissions?.[permission];
  return def && { ...def, appId: app!.id };
}

/** The app settings of one company, read with one query. */
export interface CompanyAppState {
  /** The company's plan. */
  plan: PlanId;
  /** True when the app needs a plan that the company does not have, and no owner has a grant for it. A locked app is off. */
  locked: (appId: string) => boolean;
  /** True when the app needs a plan that the company does not have, but a super admin granted it to an owner. */
  granted: (appId: string) => boolean;
  /** True when the deploy's license key ended, but this app version was released before it ended, so it keeps working. */
  fallback: (appId: string) => boolean;
  /** True when a super admin turned the app off for this company only. The company cannot turn it on. */
  blocked: (appId: string) => boolean;
  /** Set while the company's partner is paused: the partner's name. Every app is off. */
  pausedBy: string | null;
  enabled: (appId: string) => boolean;
  /** The roles that have a permission in this company. */
  roles: (permission: string) => CompanyRole[];
}

/** The plan an installed app needs, or undefined when it is free. */
export const appPlan = (appId: string): PaidPlan | undefined => catalog.find((a) => a.id === appId)?.plan;

export async function companyAppState(env: Env, companyId: string): Promise<CompanyAppState> {
  const paid = catalog.some((a) => a.plan);
  const [rows, blocks, planState, ownerApps, link] = await Promise.all([
    env.DB.prepare("SELECT app_id, enabled, permissions FROM company_apps WHERE company_id = ?")
      .bind(companyId)
      .all<{ app_id: string; enabled: number; permissions: string }>(),
    companyBlocks(env, companyId),
    // Read the plan and the grants only when an installed app needs a plan.
    paid ? companyPlan(env, companyId) : Promise.resolve(null),
    paid ? ownerGrants(env, companyId) : Promise.resolve(new Set<string>()),
    partnerLink(env, companyId)
  ]);
  const pausedBy = link?.paused ? link.name : null;
  const plan: PlanId = planState?.plan ?? "free";
  // A grant counts only when the deploy's license key allows grants for the app's plan.
  const ceiling = grantCeiling(planState?.license ?? null);
  const hasGrant = (appId: string) => ownerApps.has(appId) && planIncludes(ceiling, appPlan(appId));
  const byApp = new Map(rows.results.map((r) => [r.app_id, r]));
  // An ended license key keeps app versions released before its last day. See fallbackCovers().
  const ended = planState?.license && !planState.license.ok ? planState.license.ended : undefined;
  const fallback = (appId: string) =>
    !planIncludes(plan, appPlan(appId)) && !hasGrant(appId) && fallbackCovers(ended, catalog.find((a) => a.id === appId) ?? {});
  const granted = (appId: string) => !planIncludes(plan, appPlan(appId)) && hasGrant(appId);
  const locked = (appId: string) => !planIncludes(plan, appPlan(appId)) && !hasGrant(appId) && !fallback(appId);
  const blocked = (appId: string) => blocks.has(appId);
  return {
    plan,
    locked,
    granted,
    fallback,
    blocked,
    pausedBy,
    enabled: (appId) => {
      if (pausedBy) return false;
      if (siteAppOff(appId)) return false;
      if (blocked(appId)) return false;
      if (locked(appId)) return false;
      const row = byApp.get(appId);
      if (row) return row.enabled === 1;
      return catalog.find((a) => a.id === appId)?.enabledByDefault ?? true;
    },
    roles: (permission) => {
      const def = permissionDef(permission);
      if (!def) throw new Error(`No installed app declares the permission "${permission}".`);
      let chosen: unknown;
      try {
        chosen = JSON.parse(byApp.get(def.appId)?.permissions ?? "{}")[permission];
      } catch {
        chosen = undefined;
      }
      return rolesWithPermission(def, Array.isArray(chosen) ? chosen : null);
    }
  };
}

/** The apps that a super admin turned off for one company. Before migration 0010 runs, there are none. */
export async function companyBlocks(env: Env, companyId: string): Promise<Set<string>> {
  try {
    const rows = await env.DB.prepare("SELECT app_id FROM company_app_blocks WHERE company_id = ?").bind(companyId).all<{ app_id: string }>();
    return new Set(rows.results.map((r) => r.app_id));
  } catch (e) {
    if (/no such table/i.test(String(e))) return new Set();
    throw e;
  }
}

/**
 * True when a super admin turned the app off for the whole site.
 * It reads the site settings that this isolate loaded last. siteMiddleware and the cron load them.
 * Routes outside /api/ must call loadSite() first.
 */
export function siteAppOff(appId: string): boolean {
  return !!siteState()?.appsOff.includes(appId);
}

const appName = (appId: string) => catalog.find((a) => a.id === appId)?.name ?? appId;

/** The error for an app that needs a plan the company does not have. */
export function planRequiredError(appId: string): HttpError {
  const plan = appPlan(appId) ?? "director";
  return new HttpError(
    403,
    `${appName(appId)} is part of the ${PLANS[plan].name} plan. Ask the owner of this site to upgrade the plan in Site settings.`,
    "plan_required"
  );
}

/**
 * The error for an app that is off in a company. Apps can throw it from their own access checks.
 * Pass the company's state to get the plan message for a locked app.
 */
export function appOffError(appId: string, state?: Partial<Pick<CompanyAppState, "locked" | "blocked" | "pausedBy">>): HttpError {
  if (state?.pausedBy) return pausedError(state.pausedBy);
  if (state?.locked?.(appId)) return planRequiredError(appId);
  if (siteAppOff(appId))
    return new HttpError(403, `The ${appName(appId)} app is off for this site. A super admin can turn it on in Site settings.`, "app_off");
  if (state?.blocked?.(appId)) return blockedError(appId);
  return new HttpError(403, `The ${appName(appId)} app is off for this company. A company owner or admin can turn it on in Company settings.`, "app_off");
}

/** The error while a company's partner is paused. */
export function pausedError(partnerName: string): HttpError {
  return new HttpError(403, `This service is paused for ${partnerName} and its clients. Your data is safe. Ask ${partnerName} about your account.`, "partner_paused");
}

/** The error for an app that a super admin turned off for one company. */
export function blockedError(appId: string): HttpError {
  return new HttpError(
    403,
    `The ${appName(appId)} app is not available for this company. Ask the owner of this site to make it available in Site settings.`,
    "app_blocked"
  );
}

/** Throws when the app is off in the company. */
export async function requireAppOn(env: Env, companyId: string, appId: string): Promise<void> {
  const state = await companyAppState(env, companyId);
  if (!state.enabled(appId)) throw appOffError(appId, state);
}

/**
 * Checks that the person is in the company, that the permission's app is on, and that their role has the permission.
 * Returns their company role. Use it in every app route that reads or changes company data.
 */
export async function requirePermission(env: Env, companyId: string, userId: string, permission: string): Promise<CompanyRole> {
  const def = permissionDef(permission);
  if (!def) throw new Error(`No installed app declares the permission "${permission}".`);
  const [role, state] = await Promise.all([companyRole(env, companyId, userId), companyAppState(env, companyId)]);
  if (!role) throw new HttpError(404, "This company does not exist, or you are not in it.");
  if (!state.enabled(def.appId)) throw appOffError(def.appId, state);
  if (!state.roles(permission).includes(role)) {
    if (role === "viewer" && !def.viewers)
      throw new HttpError(403, "You are a viewer in this company. You can look, but you cannot change anything. Ask a company owner or admin for another role.", "no_permission");
    throw new HttpError(
      403,
      `Your role in this company does not allow this: ${def.label}. Ask a company owner or admin to change it in Company settings.`,
      "no_permission"
    );
  }
  return role;
}

/** True when the person has the permission. Never throws for a missing company or an app that is off. */
export async function hasPermission(env: Env, companyId: string, userId: string, permission: string): Promise<boolean> {
  try {
    await requirePermission(env, companyId, userId, permission);
    return true;
  } catch (e) {
    if (e instanceof HttpError) return false;
    throw e;
  }
}

/** What one person can do in a company, for the web app. */
export async function companyAccess(env: Env, companyId: string, role: CompanyRole): Promise<CompanyAccess> {
  const state = await companyAppState(env, companyId);
  const disabledApps = catalog.filter((a) => !state.enabled(a.id)).map((a) => a.id);
  const lockedApps = catalog.filter((a) => state.locked(a.id)).map((a) => a.id);
  const blockedApps = catalog.filter((a) => state.blocked(a.id)).map((a) => a.id);
  const permissions: string[] = [];
  for (const app of getApps()) {
    if (!state.enabled(app.id)) continue;
    for (const id of Object.keys(app.permissions ?? {})) if (state.roles(id).includes(role)) permissions.push(id);
  }
  const closedToViewers = (perms: PermissionDef[]) => perms.length > 0 && !perms.some((p) => p.viewers);
  const hiddenApps =
    role === "viewer"
      ? getApps()
          .filter((a) => state.enabled(a.id) && closedToViewers(Object.values(a.permissions ?? {})))
          .map((a) => a.id)
      : [];
  return { role, plan: state.plan, disabledApps, lockedApps, blockedApps, hiddenApps, permissions, pausedBy: state.pausedBy };
}

export const isCompanyRole = (r: unknown): r is CompanyRole => (COMPANY_ROLES as readonly unknown[]).includes(r);

/**
 * True when this person sees only their own items in the app: the app has "access": "own" and the person is a member or a viewer.
 * Owners and admins always see everything. The app filters its lists and checks single items with this.
 */
export function ownItemsOnly(appId: string, role: CompanyRole | null): boolean {
  return limitedToWorkspaces(role) && getCatalog().find((a) => a.id === appId)?.access === "own";
}
