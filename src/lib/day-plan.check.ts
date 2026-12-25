// Self-check: npx jiti src/lib/day-plan.check.ts
import assert from "node:assert";
import { nowTask } from "./day-plan";
import type { Task } from "./types";

const t = (id: number, title: string, x: Partial<Task> = {}) =>
  ({ id, title, status: "new", priority: "medium", due_time: null, end_time: null, leave_min: null, focus: null, ...x }) as Task;
const shop = t(1, "קניות", { due_time: "10:00", end_time: "14:00" });
const padel = t(2, "פאדל", { due_time: "19:30", leave_min: 30 });
const receipt = t(3, "להוציא קבלה", { priority: "high" });
const nails = t(4, "לקצוץ ציפורניים");
const all = [nails, padel, receipt, shop];
const at = (hm: string, skip?: (x: Task) => boolean) => {
  const n = nowTask(all, hm, skip);
  return n && [n.task.id, n.past];
};
assert.deepEqual(at("12:00"), [1, false]); // inside its slot
assert.deepEqual(at("14:05"), [1, true]); // over: was it done?
assert.deepEqual(at("14:05", (x) => x.id === 1), [3, false]); // waved away: the important one
assert.deepEqual(at("18:20", (x) => x.id === 1), [2, false]); // leaves at 19:00, so it shows from 18:15
assert.deepEqual(at("08:00"), [3, false]); // nothing soon
assert.equal(nowTask([], "08:00"), null);
console.log("ok");
