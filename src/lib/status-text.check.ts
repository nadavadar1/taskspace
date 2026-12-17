// Self-check: npx jiti src/lib/status-text.check.ts
import assert from "node:assert/strict";
import { statusText } from "./status-text";
import { defaultLeave } from "./constants";
import type { Space, Task } from "./types";

const t = (id: number, title: string, due_date: string | null, due_time: string | null = null, extra: Partial<Task> = {}) =>
  ({ id, space_id: 1, title, status: "new", due_date, due_time, is_event: false, ...extra }) as Task;
const spaces = [{ id: 1, name: "אישי" }] as Space[];
const text = statusText(
  [
    t(1, "ישן", "2026-12-15"),
    t(2, "פאדל", "2026-12-17", "07:00"),
    t(3, "מחר", "2026-12-18"),
    t(4, "סגור", "2026-12-17", null, { status: "done" }),
    t(5, "☀️ רוטינת בוקר", "2026-12-17"),
    t(6, "מבחן ישן", "2026-12-10", null, { is_event: true }),
  ],
  spaces, "2026-12-17", false,
);
assert.match(text, /באיחור \(1\)\n• ישן \(אישי, 15\.12\)/);
assert.match(text, /היום \(1\)\n• 07:00 פאדל \(אישי\)/);
assert.match(text, /מחר \(1\)/);
assert.doesNotMatch(text, /סגור|רוטינ|מבחן ישן/);
assert.match(text, /סה״כ פתוחות: 3 · אישי 3/);

assert.equal(defaultLeave("פאדל בפאדל דקל"), 30);
assert.equal(defaultLeave("אימון פאדל בסביון"), 40);
assert.equal(defaultLeave("שיעור ביפו"), 10);
assert.equal(defaultLeave("ישיבה בקריה"), 45);
assert.equal(defaultLeave("טניס"), 30);
assert.equal(defaultLeave("פגישה בזום עם מיה"), null);
assert.equal(defaultLeave("לשלוח לסימון תזכורת לאימון"), null);
assert.equal(defaultLeave("אינסטגרם ריל 3 טעויות"), null);
console.log("ok");
