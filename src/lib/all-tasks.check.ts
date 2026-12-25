// Self-check: npx jiti src/lib/all-tasks.check.ts
import assert from "node:assert";
import { bucketOf, claudeOpener, lightestDay } from "./all-tasks";
import type { Status } from "./types";

const T = "2026-12-25";
const b = (due_date: string | null, status: Status = "new") => bucketOf({ due_date, status }, T);
assert.deepEqual(
  [b("2026-12-20"), b(T), b("2026-12-26"), b("2027-01-01"), b("2027-01-02"), b(null), b(T, "on_hold")],
  ["today", "today", "week", "week", "later", "someday", "waiting"],
);

const o = (description: string, title = "") => claudeOpener({ id: 7, title, description });
assert.equal(o("לכתוב לClaude 'פאדל מדומה, זזתי'"), "פאדל מדומה, זזתי");
assert.equal(o("ואז לכתוב ל-Claude 'לידים טיקטוק, התנתקתי'"), "לידים טיקטוק, התנתקתי");
assert.equal(o("לכתוב 'לידים' בצ'אט 'אדרבה לקוחות'"), "לידים");
assert.equal(o("להחליט. צ'אט: האתר"), "האתר");
assert.equal(o("צ'אט: 'סטודיו אייפון'"), "סטודיו אייפון");
assert.equal(o("ולכתוב ל-Claude: פאדל מדומה, תמונות"), "פאדל מדומה, תמונות");
assert.equal(o("בצ'אט חדש לכתוב: ווידג'ט. עושים יחד"), "ווידג'ט");
assert.equal(o("אצל: Claude\n\nתדריך"), "7");
assert.equal(o("לאסוף חשבוניות: Claude, Suno, Kabla"), null);
assert.equal(o("Claude מעצב עד 26.12"), null);
assert.equal(o("", "להביא מספרים לצ׳אט אדרבה"), null);

assert.equal(lightestDay([{ due_date: "2026-12-26" }, { due_date: "2026-12-27" }, { due_date: null }], T), "2026-12-28");
assert.equal(lightestDay([], T), "2026-12-26");
console.log("ok");
