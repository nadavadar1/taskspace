// Self-check: npx jiti src/lib/suggest.check.ts
import assert from "node:assert";
import { DAY_MAX, latestDay, suggestPlan } from "./suggest";
import type { Task } from "./types";

const today = "2026-12-25";
let id = 0;
const t = (title: string, due_date: string | null, x: Partial<Task> = {}) =>
  ({ id: ++id, title, description: "", due_date, due_time: null, status: "new", priority: "medium", recurrence: "none", ...x }) as Task;

assert.equal(latestDay(t("טיקטוק: לתזמן 27.12 ו-29.12", "2026-12-26"), today), "2026-12-26");
assert.equal(latestDay(t("לאשר סטורי 27–31.12", "2026-12-26"), today), "2026-12-26"); // a range starts at its first day
assert.equal(latestDay(t("להסתיר ריל (9.12)", "2026-12-26"), today), null); // the past is no deadline
assert.equal(latestDay(t("ריל 7.1", "2026-12-26"), today), "2027-01-06"); // over the new year

const crowd = [
  ...Array.from({ length: 6 }, (_, i) => t(`גמישה ${i}`, "2026-12-26")),
  t("בשעה", "2026-12-26", { due_time: "18:30" }),
  t("חשובה", "2026-12-26", { priority: "high" }),
  t("לתזמן 27.12", "2026-12-26"),
  t("חוזרת", "2026-12-26", { recurrence: "weekly" }),
  t("מחכה", null),
  t("רעיון: פעם", null),
];
const { moves, after } = suggestPlan(crowd, [], today);
const moved = moves.map((m) => m.task.title);
for (const fixed of ["בשעה", "חשובה", "לתזמן 27.12", "חוזרת", "רעיון: פעם"]) assert.ok(!moved.includes(fixed), fixed);
assert.equal(after[0], DAY_MAX);
assert.ok(moved.includes("מחכה"));
assert.ok(after.every((n) => n <= DAY_MAX));
assert.equal(new Set(moves.map((m) => m.task.id)).size, moves.length); // nobody moves twice
assert.equal(suggestPlan([t("אחת", "2026-12-26")], [], today).moves.length, 0);
console.log("ok");
