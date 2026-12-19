import "server-only";
import { isClosed, isLesson, isOpenTask, isRoutine } from "./constants";
import { addDays, isHHMM, isISO, nowHHMM, shiftTime, todayISO } from "./dates";
import { planPrep } from "./event-prep";
import { HELPER_DAILY_LIMIT, addHelperLog, helperLog } from "./helper";
import { parseQuickTask } from "./quick-parse";
import { newChecklistId } from "./recurrence";
import { sortMessage } from "./sort-message";
import { createTask, getTask, listSpaces, listTasks, updateTask, updateTaskFull } from "./store";
import { markSeen } from "./telegram";
import type { Space, Task } from "./types";

/**
 * What an outside assistant may change: add, close, reopen, move. No deleting. Shared by /helper (Instinct) and
 * /api/mcp (Claude and Muse on the phone). `who` decides the Telegram bot: only Claude's changes are sent, the rest are
 * marked seen.
 */
export type Who = "instinct" | "claude" | "muse";
export type Result = "ok" | "no" | "limit";

const MAX_ADD = 20;

/** Spaces an assistant must never see or touch: what Muse reads is kept at Meta, so army tasks stay out. By name, so a renamed space still has to contain "צבא". */
const HIDDEN: Partial<Record<Who, RegExp>> = { muse: /צבא/ };

export const visibleSpaces = (spaces: Space[], who: Who) => spaces.filter((s) => !HIDDEN[who]?.test(s.name));

/** Only rows in the spaces this assistant may see; a row whose space is unknown is dropped too. */
export function inSpaces<T extends { space_id: number }>(rows: T[], spaces: Space[]): T[] {
  const ids = new Set(spaces.map((s) => s.id));
  return rows.filter((r) => ids.has(r.space_id));
}

export const doneToday = (t: Task, today: string) =>
  t.status === "done" && !t.is_event && !isRoutine(t) && !!t.completed_at && todayISO(new Date(t.completed_at)) === today;

/** Open tasks and coming events, by when they are due. */
export function taskGroups(tasks: Task[], today: string): [string, Task[]][] {
  const tomorrow = addDays(today, 1);
  const week = addDays(today, 7);
  const order = (t: Task) => `${t.due_date ?? "9"} ${t.due_time ?? "99"}`;
  const shown = tasks
    .filter((t) => isOpenTask(t) || (t.is_event && !!t.due_date && t.due_date >= today))
    .sort((a, b) => order(a).localeCompare(order(b)));
  // what was started and left hanging comes first, so the morning summary does not lose it among dated tasks
  const started = shown.filter((t) => t.status === "in_progress");
  const rest = shown.filter((t) => t.status !== "in_progress");
  return [
    ["בתהליך (התחלתי ולא סיימתי)", started],
    ["באיחור", rest.filter((t) => t.due_date && t.due_date < today)],
    ["היום", rest.filter((t) => t.due_date === today)],
    ["מחר", rest.filter((t) => t.due_date === tomorrow)],
    ["השבוע הקרוב", rest.filter((t) => t.due_date && t.due_date > tomorrow && t.due_date <= week)],
    ["בהמשך", rest.filter((t) => t.due_date && t.due_date > week)],
    ["בלי תאריך", rest.filter((t) => !t.due_date)],
  ];
}

async function record(who: Who, ids: (number | null | undefined)[], text: string): Promise<void> {
  if (who !== "claude") await markSeen(ids);
  await addHelperLog(who === "instinct" ? text : `${who === "claude" ? "Claude" : "Muse"}: ${text}`);
}

/** A runaway or tricked assistant can do only so much in a day (all assistants share the count). */
export async function overLimit(): Promise<boolean> {
  const today = todayISO();
  return (await helperLog()).filter((e) => todayISO(new Date(e.at)) === today).length >= HELPER_DAILY_LIMIT;
}

/** One line per task; "#space", dates and times are read the same way as in the app's quick add. */
export async function addTasks(text: string, who: Who): Promise<Task[] | null> {
  const [allSpaces, allTasks] = await Promise.all([listSpaces(), listTasks()]);
  const spaces = visibleSpaces(allSpaces, who);
  const tasks = inSpaces(allTasks, spaces);
  const pieces = spaces.length ? sortMessage(text.slice(0, 2000), spaces, tasks).slice(0, MAX_ADD) : [];
  if (!pieces.length) return null;
  const today = todayISO();
  const fallback = spaces.find((s) => s.name === "אישי") ?? spaces[0];
  const added: Task[] = [];
  for (const piece of pieces) {
    const p = parseQuickTask(piece.title, { today, spaces });
    const plan = p.due_date && p.due_time ? planPrep(p.title, p.note, p.due_date, p.due_time, today, nowHHMM()) : null;
    const space = spaces.find((s) => s.id === (p.space_id ?? piece.space_id)) ?? fallback;
    const lesson = isLesson(p, space.name);
    const t = await createTask({
      is_event: lesson,
      space_id: space.id,
      title: p.title,
      description: [piece.description, p.note].filter(Boolean).join("\n"),
      priority: p.priority ?? "medium",
      due_date: p.due_date,
      due_time: p.due_time,
      end_time: p.end_time,
      leave_min: lesson ? null : (plan?.leave ?? null),
      checklist: lesson ? [] : (plan?.steps ?? []).map((s) => ({ id: newChecklistId(), text: s, done: false })),
      recurrence: lesson ? "none" : p.recurrence,
      recurrence_n: p.recurrence_n,
    });
    await record(who, [t.id], `נוספה: ${t.title} (${[space.name, t.due_date, t.due_time].filter(Boolean).join(", ")})`);
    added.push(t);
  }
  return added;
}

async function find(id: number, who: Who): Promise<Task | null> {
  const task = Number.isInteger(id) && id > 0 && id < 2 ** 31 ? await getTask(id) : null;
  if (!task || !HIDDEN[who]) return task;
  return inSpaces([task], visibleSpaces(await listSpaces(), who))[0] ?? null;
}

export async function markDone(id: number, who: Who): Promise<Result> {
  const task = await find(id, who);
  if (!task) return "no";
  const today = todayISO();
  const routine = isRoutine(task) && !isClosed(task.status) && !task.is_event;
  if (!isOpenTask(task) && !(routine && !!task.due_date && task.due_date <= today)) return "no";
  const { spawned } = await updateTaskFull(id, { status: "done" });
  await record(who, [id, spawned?.id], `סומנה כבוצעה: ${task.title}`);
  return "ok";
}

/** Reopening a repeating task would leave it beside the next round it already made. */
export async function reopen(id: number, who: Who): Promise<Result> {
  const task = await find(id, who);
  if (!task || !doneToday(task, todayISO()) || task.recurrence !== "none") return "no";
  await updateTask(id, { status: "new" });
  await record(who, [id], `נפתחה שוב: ${task.title}`);
  return "ok";
}

/** Empty date = no date (not for repeating tasks); a time needs a date. */
export async function move(id: number, date: string, time: string, who: Who): Promise<Result> {
  const task = await find(id, who);
  if (!task || !isOpenTask(task)) return "no";
  const real = isISO(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  if ((date && !real) || (time && (!isHHMM(time) || !date)) || (!date && task.recurrence !== "none")) return "no";
  const mins = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  // a slot keeps its length when its start moves
  const end = time && task.due_time && task.end_time ? shiftTime(task.end_time, mins(time) - mins(task.due_time)) : null;
  await updateTask(id, {
    due_date: date || null,
    ...(date ? { due_time: time || null } : {}),
    ...(time ? { end_time: end && end > time ? end : null } : {}),
  });
  const at = (d: string | null, t: string | null) => [d || "בלי תאריך", t].filter(Boolean).join(" ");
  await record(who, [id], `הועברה: ${task.title}, מ-${at(task.due_date, task.due_time)} ל-${at(date, time)}`);
  return "ok";
}
