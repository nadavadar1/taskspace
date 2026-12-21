// Self-check: npx jiti src/lib/briefs.check.ts
import assert from "node:assert/strict";
import { DETAILS_MAX, addNote, isTurn, turnOf } from "./briefs";

const first = addNote("", "הוק: אבא לימד אותי", "Muse", "21.12 19:00", "claude")!;
assert.equal(turnOf({ description: first }), "claude");
const second = addNote(first, "הטיוטה מוכנה", "Claude", "22.12 10:00", "muse")!;
assert.equal(turnOf({ description: second }), "muse");
assert.equal(second.match(/אצל:/g)?.length, 1);
assert.ok(second.indexOf("הוק: אבא") < second.indexOf("הטיוטה מוכנה"));
// what was already written in a plain task stays
assert.ok(addNote("הערה ישנה של נדב", "x", "Muse", "s", "nadav")!.includes("הערה ישנה של נדב"));
assert.equal(turnOf({ description: "אצל: אמא" }), null);
assert.equal(turnOf({ description: "" }), null);
assert.equal(addNote(first, "א".repeat(DETAILS_MAX), "Muse", "s", "claude"), null);
assert.ok(!isTurn("toString") && isTurn("nadav"));
console.log("ok");
