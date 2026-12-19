import { HttpError, newId, nowIso, type Env } from "@openact/core/server";
import { addDays, isDate, isTimeZone, localDate } from "../shared/rules.ts";
import { shiftsOf, sourcePunches } from "./store.ts";

/*
 * The WorkSpent service for other apps, such as DirectCare and Orbytt.
 * Another app reads it with appService<WorkSpentSync>("workspent", "sync"), after it checks that WorkSpent is on
 * for the company with companyAppState. It never reads WorkSpent tables itself.
 *
 * The other app keeps its own record (a home, a staff member). WorkSpent keeps the PIN and the hours.
 * Each call names the other app (sourceApp) and that app's own key (sourceKey), so a second call updates the same row.
 */

export interface SyncLocation {
  sourceApp: string;
  sourceKey: string;
  name: string;
  timeZone: string;
  /** A volunteer location. Nobody is paid, so the day, week and meal flags stay off. Leave it out to keep the saved choice. */
  isVolunteer?: boolean;
}

export interface SyncPerson {
  sourceApp: string;
  sourceKey: string;
  name: string;
  /** The person's OpenAct account, when they have one in the company. */
  userId?: string | null;
  /** The sourceKey values of the person's locations, from the same app. */
  locationKeys: string[];
  isActive?: boolean;
}

export interface HoursQuery {
  sourceApp: string;
  /** The sourceKey values of the people to read. Leave it out to read every person of the app who has hours. */
  sourceKeys?: string[];
  /** The first and last local date, such as 2026-11-01. At most 366 days. */
  from: string;
  to: string;
}

export interface HoursShift {
  /** The local date of the clock-in, in the time zone of the location. */
  date: string;
  /** The sourceKey of the location, when the same app made it. */
  locationKey: string | null;
  inAt: string;
  outAt: string;
  minutes: number;
  /** True when a manager approved the pay period that holds the date. */
  approved: boolean;
}

export interface PersonHours {
  sourceKey: string;
  minutes: number;
  approvedMinutes: number;
  shifts: HoursShift[];
}

export interface WorkSpentSync {
  upsertLocation(env: Env, companyId: string, input: SyncLocation): Promise<{ id: string }>;
  upsertPerson(env: Env, companyId: string, input: SyncPerson): Promise<{ id: string }>;
  /** The finished shifts of the people that one app made. Open shifts are left out. The app never reads WorkSpent tables. */
  hoursFor(env: Env, companyId: string, input: HoursQuery): Promise<PersonHours[]>;
}

const volunteerJson = (current: string | null | undefined, on: boolean): string => {
  let raw: Record<string, unknown> = {};
  try {
    const v = JSON.parse(current || "{}");
    if (v && typeof v === "object" && !Array.isArray(v)) raw = v as Record<string, unknown>;
  } catch {
    raw = {};
  }
  if (on) raw.volunteer = true;
  else delete raw.volunteer;
  return JSON.stringify(raw);
};

function checkKeys(sourceApp: unknown, sourceKey: unknown) {
  if (typeof sourceApp !== "string" || !/^[a-z][a-z0-9-]{1,30}$/.test(sourceApp)) throw new HttpError(400, "sourceApp must be an app id.");
  if (typeof sourceKey !== "string" || !sourceKey || sourceKey.length > 120) throw new HttpError(400, "sourceKey must be text of 120 characters or fewer.");
}

const cleanName = (v: unknown) => {
  if (typeof v !== "string" || !v.trim() || v.trim().length > 100) throw new HttpError(400, "name must be text of 100 characters or fewer.");
  return v.trim();
};

export const sync: WorkSpentSync = {
  async upsertLocation(env, companyId, input) {
    checkKeys(input.sourceApp, input.sourceKey);
    const name = cleanName(input.name);
    if (!isTimeZone(input.timeZone)) throw new HttpError(400, "timeZone must be an IANA time zone, such as America/Los_Angeles.");
    if (input.isVolunteer !== undefined && typeof input.isVolunteer !== "boolean") throw new HttpError(400, "isVolunteer must be true or false.");
    const found = await env.DB.prepare("SELECT id, flags_json FROM workspent_locations WHERE company_id = ? AND source_app = ? AND source_key = ?")
      .bind(companyId, input.sourceApp, input.sourceKey)
      .first<{ id: string; flags_json: string }>();
    const now = nowIso();
    if (found) {
      const flags = input.isVolunteer === undefined ? found.flags_json : volunteerJson(found.flags_json, input.isVolunteer);
      await env.DB.prepare("UPDATE workspent_locations SET name = ?, time_zone = ?, flags_json = ?, updated_at = ? WHERE id = ? AND company_id = ?")
        .bind(name, input.timeZone, flags, now, found.id, companyId)
        .run();
      return { id: found.id };
    }
    const id = newId();
    // A new location starts with pay periods of 2 weeks from the Sunday of this week. An admin can change it.
    const today = localDate(Date.now(), input.timeZone);
    const sunday = new Date(Date.parse(today + "T00:00:00Z") - new Date(today + "T00:00:00Z").getUTCDay() * 86_400_000).toISOString().slice(0, 10);
    await env.DB.prepare(
      `INSERT INTO workspent_locations (id, company_id, name, time_zone, clock_rule, period_kind, period_start_date, flags_json, source_app, source_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'on_site', 'biweekly', ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, companyId, name, input.timeZone, sunday, input.isVolunteer ? volunteerJson("{}", true) : "{}", input.sourceApp, input.sourceKey, now, now)
      .run();
    return { id };
  },

  async upsertPerson(env, companyId, input) {
    checkKeys(input.sourceApp, input.sourceKey);
    const name = cleanName(input.name);
    if (!Array.isArray(input.locationKeys) || input.locationKeys.length > 200) throw new HttpError(400, "locationKeys must be a list.");
    let userId: string | null = null;
    if (input.userId) {
      const m = await env.DB.prepare("SELECT 1 FROM company_members WHERE company_id = ? AND user_id = ?").bind(companyId, input.userId).first();
      if (m) userId = input.userId;
    }
    const locs = input.locationKeys.length
      ? (
          await env.DB.prepare(
            `SELECT id FROM workspent_locations WHERE company_id = ? AND source_app = ? AND source_key IN (${input.locationKeys.map(() => "?").join(",")})`
          )
            .bind(companyId, input.sourceApp, ...input.locationKeys)
            .all<{ id: string }>()
        ).results.map((r) => r.id)
      : [];
    const found = await env.DB.prepare("SELECT id FROM workspent_people WHERE company_id = ? AND source_app = ? AND source_key = ?")
      .bind(companyId, input.sourceApp, input.sourceKey)
      .first<{ id: string }>();
    // An account links to one person only. Keep an existing link of another person.
    if (userId) {
      const taken = await env.DB.prepare("SELECT id FROM workspent_people WHERE company_id = ? AND user_id = ? AND id != ?")
        .bind(companyId, userId, found?.id ?? "")
        .first();
      if (taken) userId = null;
    }
    const now = nowIso();
    const id = found?.id ?? newId();
    const active = input.isActive === false ? 0 : 1;
    const stmts: D1PreparedStatement[] = [
      found
        ? env.DB.prepare("UPDATE workspent_people SET name = ?, user_id = COALESCE(?, user_id), is_active = ?, updated_at = ? WHERE id = ? AND company_id = ?").bind(
            name,
            userId,
            active,
            now,
            id,
            companyId
          )
        : env.DB.prepare(
            `INSERT INTO workspent_people (id, company_id, name, user_id, source_app, source_key, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(id, companyId, name, userId, input.sourceApp, input.sourceKey, active, now, now),
      env.DB.prepare(
        `DELETE FROM workspent_person_locations WHERE person_id = ? AND company_id = ?
         AND location_id IN (SELECT id FROM workspent_locations WHERE company_id = ? AND source_app = ?)`
      ).bind(id, companyId, companyId, input.sourceApp),
      ...locs.map((l) =>
        env.DB.prepare("INSERT OR IGNORE INTO workspent_person_locations (person_id, location_id, company_id) VALUES (?, ?, ?)").bind(id, l, companyId)
      )
    ];
    await env.DB.batch(stmts);
    return { id };
  },

  async hoursFor(env, companyId, input) {
    checkKeys(input.sourceApp, "x");
    if (!isDate(input.from) || !isDate(input.to) || input.from > input.to) throw new HttpError(400, "from and to must be dates, such as 2026-11-01, and from must not be after to.");
    if (Date.parse(input.to) - Date.parse(input.from) > 366 * 86_400_000) throw new HttpError(400, "Read at most 366 days at a time.");
    const keys = input.sourceKeys ? new Set(input.sourceKeys) : null;
    if (input.sourceKeys && (!Array.isArray(input.sourceKeys) || input.sourceKeys.length > 5000)) throw new HttpError(400, "sourceKeys must be a list of 5000 keys or fewer.");
    const [people, locations, periods] = await env.DB.batch([
      env.DB.prepare("SELECT id, source_key FROM workspent_people WHERE company_id = ? AND source_app = ?").bind(companyId, input.sourceApp),
      env.DB.prepare("SELECT id, time_zone, flags_json, source_app, source_key FROM workspent_locations WHERE company_id = ?").bind(companyId),
      env.DB.prepare("SELECT location_id, start_date, end_date FROM workspent_periods WHERE company_id = ? AND status = 'approved'").bind(companyId)
    ]);
    const keyOf = new Map((people!.results as Array<{ id: string; source_key: string }>).map((p) => [p.id, p.source_key]));
    const locs = new Map(
      (locations!.results as Array<{ id: string; time_zone: string; flags_json: string; source_app: string | null; source_key: string | null }>).map((l) => [l.id, l])
    );
    const approvedAt = (locationId: string, date: string) =>
      (periods!.results as Array<{ location_id: string; start_date: string; end_date: string }>).some(
        (p) => p.location_id === locationId && p.start_date <= date && date <= p.end_date
      );
    // Read a day more than the dates, so a shift near midnight in any time zone is whole.
    const rows = await sourcePunches(env, companyId, input.sourceApp, addDays(input.from, -2) + "T00:00:00.000Z", addDays(input.to, 2) + "T23:59:59.999Z");
    const byLocation = new Map<string, typeof rows>();
    for (const r of rows) byLocation.set(r.location_id, [...(byLocation.get(r.location_id) ?? []), r]);
    const out = new Map<string, PersonHours>();
    const now = Date.now();
    for (const [locationId, list] of byLocation) {
      const loc = locs.get(locationId);
      if (!loc) continue;
      for (const [personId, shifts] of shiftsOf(list, loc.time_zone, loc.flags_json, now)) {
        const sourceKey = keyOf.get(personId);
        if (!sourceKey || (keys && !keys.has(sourceKey))) continue;
        for (const s of shifts) {
          if (!s.inAt || !s.outAt || s.date < input.from || s.date > input.to) continue;
          const entry = out.get(sourceKey) ?? { sourceKey, minutes: 0, approvedMinutes: 0, shifts: [] };
          const approved = approvedAt(locationId, s.date);
          entry.shifts.push({
            date: s.date,
            locationKey: loc.source_app === input.sourceApp ? loc.source_key : null,
            inAt: s.inAt,
            outAt: s.outAt,
            minutes: s.minutes,
            approved
          });
          entry.minutes += s.minutes;
          if (approved) entry.approvedMinutes += s.minutes;
          out.set(sourceKey, entry);
        }
      }
    }
    if (keys) for (const k of keys) if (!out.has(k) && [...keyOf.values()].includes(k)) out.set(k, { sourceKey: k, minutes: 0, approvedMinutes: 0, shifts: [] });
    for (const e of out.values()) e.shifts.sort((a, b) => a.inAt.localeCompare(b.inAt));
    return [...out.values()].sort((a, b) => a.sourceKey.localeCompare(b.sourceKey));
  }
};
