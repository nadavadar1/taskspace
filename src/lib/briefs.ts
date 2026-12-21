import type { Task } from "./types";

/**
 * A brief is a plain task whose details carry a full text: Muse writes what to make, Claude writes what is ready.
 * The first line says whose turn it is; every note is added below the ones before it, so nothing is overwritten.
 */
export type Turn = "claude" | "muse" | "nadav";

export const TURN_NAME: Record<Turn, string> = { claude: "Claude", muse: "Muse", nadav: "נדב" };
/** The longest task details the store keeps. */
export const DETAILS_MAX = 10_000;

const HEAD = /^אצל: (.+)(?:\n|$)/;

export const isTurn = (v: unknown): v is Turn => typeof v === "string" && Object.hasOwn(TURN_NAME, v);

/** Whose turn it is, or null for a task that is not a brief. */
export function turnOf(t: Pick<Task, "description">): Turn | null {
  const name = t.description.match(HEAD)?.[1].trim();
  return (Object.keys(TURN_NAME) as Turn[]).find((k) => TURN_NAME[k] === name) ?? null;
}

/** The details with one more note and a new turn; null when it would not fit. */
export function addNote(details: string, note: string, by: string, stamp: string, next: Turn): string | null {
  const before = turnOf({ description: details }) ? details.replace(HEAD, "") : details;
  const out = [`אצל: ${TURN_NAME[next]}`, before.trim(), `— ${by}, ${stamp}\n${note.trim()}`].filter(Boolean).join("\n\n");
  return out.length > DETAILS_MAX ? null : out;
}
