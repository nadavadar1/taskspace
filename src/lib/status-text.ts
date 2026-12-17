import { addDays } from "./dates";
import { isClosed, isRoutine } from "./constants";
import type { Space, Task } from "./types";

const MAX_PER_PART = 15;

/** The Telegram status, morning and evening: overdue, today, tomorrow, and how much is open in each space. */
export function statusText(tasks: Task[], spaces: Space[], today: string, evening: boolean): string {
  const name = new Map(spaces.map((s) => [s.id, s.name]));
  const open = tasks.filter((t) => !isClosed(t.status) && !isRoutine(t));
  const byClock = (a: Task, b: Task) => (a.due_time ?? "99").localeCompare(b.due_time ?? "99") || a.id - b.id;
  const tomorrow = addDays(today, 1);
  // an event (a class, an exam) is to know about on its day, never "overdue"
  const overdue = open.filter((t) => !t.is_event && t.due_date && t.due_date < today).sort((a, b) => a.due_date!.localeCompare(b.due_date!));
  const todays = open.filter((t) => t.due_date === today).sort(byClock);
  const tomorrows = open.filter((t) => t.due_date === tomorrow).sort(byClock);

  const item = (t: Task, withDate = false) =>
    `• ${t.due_time ? `${t.due_time} ` : ""}${t.title} (${[name.get(t.space_id), withDate && t.due_date!.slice(8, 10) + "." + t.due_date!.slice(5, 7)].filter(Boolean).join(", ")})`;
  const part = (head: string, list: Task[], withDate = false) => {
    if (!list.length) return [];
    const lines = list.slice(0, MAX_PER_PART).map((t) => item(t, withDate));
    if (list.length > MAX_PER_PART) lines.push(`ועוד ${list.length - MAX_PER_PART}`);
    return [`${head} (${list.length})`, ...lines, ""];
  };

  const counts = new Map<string, number>();
  for (const t of open.filter((t) => !t.is_event)) counts.set(name.get(t.space_id) ?? "?", (counts.get(name.get(t.space_id) ?? "?") ?? 0) + 1);
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const perSpace = [...counts].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} ${n}`).join(" · ");

  return [
    evening ? "🌙 מרחב · סטטוס ערב" : "☀️ מרחב · סטטוס בוקר",
    "",
    ...part("⏰ באיחור", overdue, true),
    ...part(evening ? "📅 נשאר מהיום" : "📅 היום", todays),
    ...part("🔜 מחר", tomorrows),
    `סה״כ פתוחות: ${total}${perSpace ? ` · ${perSpace}` : ""}`,
  ].join("\n");
}
