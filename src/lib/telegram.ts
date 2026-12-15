import "server-only";
import { ensureSchema, sql } from "./db";

/**
 * The "מרחב" Telegram bot: every two hours, 08:00–22:00 Israel time, one message with what Claude changed.
 * What Nadav did himself (the app, its agent) or Instinct did (/helper) is marked seen where it happens (markSeen),
 * so only Claude's changes, made through ~/.claude/tools/merhav.mjs with the x-source header, are sent.
 */

/** Claude's sync tool sends this header; any other caller of the task API is Nadav in the app. */
export const fromClaude = (req: Request) => req.headers.get("x-source") === "claude";

function sendingSlot(now = new Date()): boolean {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(now)
    .split(":")
    .map(Number);
  // the cron does its work every 15 minutes, so only the run in the first quarter of an even hour sends
  return m < 15 && h % 2 === 0 && h >= 8 && h <= 22;
}

const MAX_LINES = 40;

async function send(token: string, chat: string, text: string): Promise<boolean> {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
  }).catch(() => null);
  return !!res?.ok;
}

export async function markSeen(ids: (number | null | undefined)[]): Promise<void> {
  const clean = ids.filter((x): x is number => typeof x === "number");
  if (!clean.length) return;
  // tg_seen_at is not in the touch trigger's list, so this does not count as a change itself
  const db = sql();
  await db`update ts_tasks set tg_seen_at = now() where id in ${db(clean)}`;
}

async function chatId(token: string): Promise<string | null> {
  if (process.env.TELEGRAM_CHAT_ID) return process.env.TELEGRAM_CHAT_ID;
  const db = sql();
  const [row] = await db`select value from ts_settings where key = 'telegram_chat'`;
  if (row) return String(row.value);
  // shortcut: the first person who writes to the bot becomes its reader; fine while the bot's name stays private.
  // Set TELEGRAM_CHAT_ID in Vercel to pin it if that ever matters.
  type Update = { message?: { chat?: { id: number; type: string } } };
  const res = (await fetch(`https://api.telegram.org/bot${token}/getUpdates`)
    .then((r) => r.json())
    .catch(() => null)) as { result?: Update[] } | null;
  const chat = res?.result?.find((u) => u.message?.chat?.type === "private")?.message?.chat?.id;
  if (!chat) return null;
  await db`insert into ts_settings (key, value) values ('telegram_chat', ${db.json(chat)}) on conflict (key) do nothing`;
  await send(token, String(chat), "מחובר ✅ מעכשיו אשלח כאן כל שעתיים (08:00–22:00) מה Claude שינה במרחב.");
  return String(chat);
}

/** Sends one message with the changes since each task was last reported. Returns how many tasks were reported. */
export async function sendTelegramChanges(): Promise<number> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !sendingSlot()) return 0;
  await ensureSchema();
  const chat = await chatId(token);
  if (!chat) return 0;
  const db = sql();
  const rows = await db`
    select t.id, t.title, t.status, s.name as space,
           to_char(t.due_date, 'DD.MM') as d, to_char(t.due_time, 'HH24:MI') as tm,
           t.tg_seen_at is null and t.created_at > now() - interval '24 hours' as is_new,
           now() as checked_at
    from ts_tasks t join ts_spaces s on s.id = t.space_id
    where t.title !~ 'רוטינ'
      and greatest(t.created_at, coalesce(t.changed_at, t.created_at), coalesce(t.completed_at, t.created_at))
          > greatest(coalesce(t.tg_seen_at, '-infinity'::timestamptz), now() - interval '24 hours')
    order by t.id limit ${MAX_LINES}`;
  if (!rows.length) return 0;

  const lines = rows.map((r) => {
    const when = [r.d, r.tm].filter(Boolean).join(" ");
    const info = `${r.title} (${[r.space, when].filter(Boolean).join(", ")})`;
    if (r.status === "done") return `✅ בוצעה: ${r.title}`;
    if (r.status === "not_done") return `❌ לא בוצעה: ${r.title}`;
    return r.is_new ? `➕ נוספה: ${info}` : `✏️ עודכנה: ${info}`;
  });
  if (!(await send(token, chat, `מרחב · מה השתנה\n\n${lines.join("\n")}`))) return 0;
  // the database's own time of the check, so a change made a moment after it is still sent next round
  await db`update ts_tasks set tg_seen_at = ${rows[0].checked_at} where id in ${db(rows.map((r) => r.id as number))}`;
  return rows.length;
}
