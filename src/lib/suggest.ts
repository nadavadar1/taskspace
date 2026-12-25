import { PRIORITY_MAP } from "./constants";
import { addDays, diffDays } from "./dates";
import type { Task } from "./types";

/** More than this in one day and the list stops being a plan. */
export const DAY_MAX = 5;
const REACH = 10; // how many days ahead the suggestion looks

export interface Move {
  task: Task;
  from: string | null;
  to: string;
}

const pad = (n: string) => n.padStart(2, "0");

/**
 * The last day a task can still wait for. "לתזמן 27.12" planned for the 26th has to happen before the 27th,
 * so a date named in the text, from the planned day on, is a wall.
 */
export function latestDay(t: Pick<Task, "title" | "description" | "due_date">, today: string): string | null {
  const from = t.due_date ?? today;
  const walls = [...`${t.title}\n${t.description}`.matchAll(/(?<![\d.])(\d{1,2})(?:[-–]\d{1,2})?\.(\d{1,2})(?![\d])/g)]
    .filter(([, d, m]) => +d >= 1 && +d <= 31 && +m >= 1 && +m <= 12)
    .map(([, d, m]) => {
      const year = +from.slice(0, 4);
      const iso = `${year}-${pad(m)}-${pad(d)}`;
      // in December "7.1" is next month, not eleven months ago
      return diffDays(iso, from) < -180 ? `${year + 1}${iso.slice(4)}` : iso;
    })
    .filter((iso) => iso >= from && diffDays(iso, from) < 180)
    .sort();
  return walls.length ? addDays(walls[0], -1) : null;
}

/** Only what is not tied to an hour, a series or a pressing deadline may be moved by a suggestion. */
const flexible = (t: Task) =>
  !t.due_time && t.recurrence === "none" && t.status !== "on_hold" && t.priority !== "urgent" && t.priority !== "high";

/**
 * A calmer spread of the coming days: tasks leave crowded days for the emptiest later day they can wait for,
 * and a few undated ones get a day if there is still room. Plain rules, no AI cost; nothing changes until approved.
 * @param todo open tasks (on hold included), @param events calendar entries, which take room in the day too
 */
export function suggestPlan(todo: Task[], events: Task[], today: string): { moves: Move[]; before: number[]; after: number[]; days: string[] } {
  const days = Array.from({ length: REACH }, (_, i) => addDays(today, i + 1));
  const load = new Map(days.map((d) => [d, [...todo, ...events].filter((t) => t.due_date === d && t.status !== "on_hold").length]));
  const before = days.map((d) => load.get(d)!);
  const moves: Move[] = [];
  const rank = (t: Task) => PRIORITY_MAP[t.priority].rank;
  const emptiest = (list: string[]) =>
    list.filter((d) => load.get(d)! < DAY_MAX).reduce<string | null>((best, d) => (best === null || load.get(d)! < load.get(best)! ? d : best), null);
  const put = (task: Task, to: string) => {
    moves.push({ task, from: task.due_date, to });
    if (task.due_date) load.set(task.due_date, load.get(task.due_date)! - 1);
    load.set(to, load.get(to)! + 1);
  };

  for (const day of days) {
    const movable = todo
      .filter((t) => t.due_date === day && flexible(t))
      .sort((a, b) => rank(b) - rank(a) || b.id - a.id); // the least important and the newest go first
    for (const t of movable) {
      if (load.get(day)! <= DAY_MAX) break;
      const wall = latestDay(t, today);
      const to = emptiest(days.filter((d) => d > day && (!wall || d <= wall)));
      if (to) put(t, to);
    }
  }

  const waiting = todo
    .filter((t) => !t.due_date && flexible(t) && !/^רעיון|בלי תאריך/.test(t.title))
    .sort((a, b) => rank(a) - rank(b) || a.id - b.id);
  for (const t of waiting.slice(0, 3)) {
    const to = emptiest(days);
    if (to && load.get(to)! < DAY_MAX - 1) put(t, to);
  }
  return { moves: moves.sort((a, b) => a.to.localeCompare(b.to)), before, after: days.map((d) => load.get(d)!), days };
}
