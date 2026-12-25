import { PRIORITY_MAP } from "./constants";
import { shiftTime } from "./dates";
import { isMoment } from "./focus";
import type { Task } from "./types";

const rank = (t: Task) => PRIORITY_MAP[t.priority].rank;
/** by the clock, then importance; tasks without a time after the timed ones */
export const byClock = (a: Task, b: Task) =>
  (a.due_time ?? "99").localeCompare(b.due_time ?? "99") || rank(a) - rank(b) || a.id - b.id;

/**
 * The one card at the top of "היום": a timed task whose time is over (ask whether it was done), else what is
 * happening or starts within 45 minutes, else the most important untimed task, else the next timed one.
 * @param skip timed tasks the user has already waved away ("לא עכשיו")
 */
export function nowTask(todays: Task[], nowHM: string, skip: (t: Task) => boolean = () => false): { task: Task; past: boolean } | null {
  const list = todays.filter((t) => t.status !== "on_hold").sort(byClock);
  const timed = list.filter((t) => t.due_time);
  const past = timed.find((t) => (t.end_time ?? t.due_time!) <= nowHM && !skip(t));
  if (past) return { task: past, past: true };
  const open = (t: Task) => (t.end_time ?? t.due_time!) > nowHM;
  const soon = timed.find((t) => open(t) && shiftTime(t.due_time!, -(t.leave_min ?? 0) - 45) <= nowHM);
  const task = soon ?? list.find((t) => !t.due_time && !isMoment(t)) ?? timed.find(open);
  return task ? { task, past: false } : null;
}

/**
 * Pasted or dictated text → task lines. Understands checklists ("[ ]", "☐", "-", "•", "1.") with an
 * explanation line under each item (as chat apps write them); without any markers, every line is a task.
 * Headings between groups ("דחוף להיום", "0/7") are dropped when the text uses markers.
 */
const MARK = /^\s*(?:[-*•▪◦–]\s*)?(?:\[\s?[xX✓ ]?\s?\]|☐|☑|✅|⬜|□|[-*•▪◦–]|\d{1,2}[.)])\s*/;
export function splitPaste(text: string): { title: string; description: string }[] {
  let lines = text.split(/\r?\n/).map((l) => l.trim());
  // dictation gives one long line with full stops: one sentence = one task
  if (lines.filter(Boolean).length === 1)
    lines = lines.join(" ").split(/(?<=[.!?])\s+/).map((l) => l.replace(/[.!?]+$/, "").trim());
  const marked = lines.some((l) => MARK.test(l) && l.replace(MARK, "").trim());
  const out: { title: string; description: string }[] = [];
  let gap = 0;
  for (const line of lines) {
    if (!line) {
      gap++;
      continue;
    }
    if (!marked) {
      out.push({ title: line, description: "" });
    } else if (MARK.test(line)) {
      const title = line.replace(MARK, "").trim();
      if (title) out.push({ title, description: "" });
    } else {
      // the first plain line right under an item explains it; anything else is a heading
      const last = out[out.length - 1];
      if (last && !last.description && gap <= 1 && !/^\d+\s*(\/|מתוך)\s*\d+$/.test(line)) last.description = line;
    }
    gap = 0;
  }
  return out.filter((t) => t.title.length > 1).slice(0, 60);
}
