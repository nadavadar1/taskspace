import { addDays } from "./dates";
import { turnOf } from "./briefs";
import type { Task } from "./types";

/** Where every open task sits, each in exactly one place, so the counts on "הכול" always add up to the total. */
export const BUCKETS = [
  { key: "today", label: "היום", hint: "כולל מה שנשאר מימים קודמים" },
  { key: "week", label: "השבוע", hint: "שבעת הימים הקרובים" },
  { key: "later", label: "בהמשך", hint: "" },
  { key: "someday", label: "בלי תאריך", hint: "" },
  { key: "waiting", label: "מחכה", hint: "תלוי במישהו אחר" },
] as const;
export type Bucket = (typeof BUCKETS)[number]["key"];

export function bucketOf(t: Pick<Task, "status" | "due_date">, today: string): Bucket {
  if (t.status === "on_hold") return "waiting";
  if (!t.due_date) return "someday";
  if (t.due_date <= today) return "today";
  return t.due_date <= addDays(today, 7) ? "week" : "later";
}

const Q = "['׳’]";
// the text between quotes; a geresh inside a word (צ'אט, ווידג'ט) does not end it
const QUOTED = `\\s${Q}((?:[^'׳’\\n]|${Q}(?=[א-ת])){2,60})${Q}`;
// the ways the tasks say "open a Claude chat and write this"
const OPENERS = [
  new RegExp(`(?:Claude|קלוד)[^'׳’\\n.]{0,20}${QUOTED}`),
  new RegExp(`לכתוב${QUOTED} בצ${Q}אט`),
  /ל-?\s?(?:Claude|קלוד):\s*([^.\n]{2,60})/,
  new RegExp(`צ${Q}אט(?: חדש)?(?: ולכתוב| לכתוב)?:\\s*${Q}?((?:[^.'׳’\\n]|${Q}(?=[א-ת])){2,60})`),
];

/** What to write to Claude Code to go on with this task, or null when it is done without Claude. */
export function claudeOpener(t: Pick<Task, "id" | "title" | "description">): string | null {
  if (turnOf(t) === "claude") return String(t.id);
  const text = `${t.title}\n${t.description}`;
  for (const re of OPENERS) {
    const m = text.match(re)?.[1].trim();
    if (m) return m;
  }
  return null;
}

/** The emptiest of the next seven days (the nearest one on a tie), so sorting undated tasks doesn't pile them up. */
export function lightestDay(tasks: Pick<Task, "due_date">[], today: string): string {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i + 1));
  const load = (d: string) => tasks.filter((t) => t.due_date === d).length;
  return days.reduce((best, d) => (load(d) < load(best) ? d : best));
}
