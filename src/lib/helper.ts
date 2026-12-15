import "server-only";
import crypto from "node:crypto";
import { ensureSchema, sql } from "./db";

/**
 * The "side door" for an outside assistant (Instinct): its own random password, only its sha256 is kept, and a log
 * of everything it changed. Deleting the row (revoke) also ends every open session: they are signed with the hash.
 */
export interface HelperLogEntry {
  at: string;
  text: string;
}

export const HELPER_USER = "instinct";
/** A runaway or tricked assistant can do only so much in a day. */
export const HELPER_DAILY_LIMIT = 60;

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export async function helperAccess(): Promise<{ hash: string; created: string } | null> {
  await ensureSchema();
  const rows = await sql()`select value->>'hash' as hash, value->>'created' as created from ts_settings where key = 'helper_access'`;
  return rows[0]?.hash ? { hash: rows[0].hash as string, created: rows[0].created as string } : null;
}

/** Makes a new password (an old one stops working) and returns it; it cannot be read again. */
export async function createHelperAccess(): Promise<string> {
  await ensureSchema();
  const password = crypto.randomBytes(24).toString("base64url");
  const db = sql();
  await db`
    insert into ts_settings (key, value)
    values ('helper_access', ${db.json({ hash: sha(password), created: new Date().toISOString() })})
    on conflict (key) do update set value = excluded.value`;
  return password;
}

export async function revokeHelperAccess(): Promise<void> {
  await ensureSchema();
  await sql()`delete from ts_settings where key = 'helper_access'`;
}

export function helperPasswordOk(candidate: string, hash: string): boolean {
  return crypto.timingSafeEqual(Buffer.from(sha(candidate), "hex"), Buffer.from(hash, "hex"));
}

/** Newest first. */
export async function helperLog(): Promise<HelperLogEntry[]> {
  await ensureSchema();
  const rows = await sql()`
    select e->>'at' as at, e->>'text' as text
    from ts_settings, jsonb_array_elements(value) with ordinality x(e, n) where key = 'helper_log' order by n`;
  return rows.map((r) => ({ at: r.at as string, text: r.text as string }));
}

export interface TaskChange {
  id: number;
  space_id: number;
  title: string;
  status: string;
  due_date: string | null;
  due_time: string | null;
  is_new: boolean;
  at: string;
}

/** Tasks added, closed or changed in the last 24 hours, by anyone (the app, Claude, the helper). Newest first. */
export async function recentChanges(): Promise<TaskChange[]> {
  await ensureSchema();
  const rows = await sql()`
    select id, space_id, title, status, to_char(due_date, 'YYYY-MM-DD') as due_date, to_char(due_time, 'HH24:MI') as due_time,
           created_at > now() - interval '24 hours' as is_new,
           greatest(created_at, coalesce(changed_at, created_at), coalesce(completed_at, created_at)) as at
    from ts_tasks
    where title !~ 'רוטינ'
      and greatest(created_at, coalesce(changed_at, created_at), coalesce(completed_at, created_at)) > now() - interval '24 hours'
    order by at desc limit 80`;
  return rows.map((r) => ({ ...(r as unknown as TaskChange), at: new Date(r.at as string).toISOString() }));
}

/** The last 200 are kept; one statement, so two changes at once cannot lose an entry. */
export async function addHelperLog(text: string): Promise<void> {
  const db = sql();
  const entry = db.json([{ at: new Date().toISOString(), text: text.slice(0, 300) }]);
  await db`
    insert into ts_settings (key, value) values ('helper_log', ${entry})
    on conflict (key) do update
    set value = jsonb_path_query_array(excluded.value || ts_settings.value, '$[0 to 199]')`;
}
