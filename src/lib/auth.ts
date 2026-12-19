import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "ts_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function secret(): string {
  return process.env.AUTH_SECRET || process.env.APP_PASSWORD || "";
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", `taskspace:${secret()}`).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function passwordConfigured(): boolean {
  return !!process.env.APP_PASSWORD;
}

export function checkPassword(candidate: string): boolean {
  const expected = process.env.APP_PASSWORD;
  if (!expected) return false;
  return safeEqual(candidate, expected);
}

export async function startSession(): Promise<void> {
  const exp = String(Date.now() + MAX_AGE * 1000);
  const store = await cookies();
  store.set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function isAuthed(): Promise<boolean> {
  if (!secret()) return false;
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  if (!raw) return false;
  const [exp, mac] = raw.split(".");
  if (!exp || !mac) return false;
  if (Number(exp) < Date.now()) return false;
  return safeEqual(mac, sign(exp));
}

/* ---- the outside assistant's own session: a different cookie, sent only to /helper, never valid for the app ---- */

const HELPER_COOKIE = "ts_helper";
const HELPER_MAX_AGE = 60 * 60 * 24;

export async function startHelperSession(hash: string): Promise<void> {
  const exp = String(Date.now() + HELPER_MAX_AGE * 1000);
  (await cookies()).set(HELPER_COOKIE, `${exp}.${sign(`helper:${exp}:${hash}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/helper",
    maxAge: HELPER_MAX_AGE,
  });
}

export async function isHelper(hash: string): Promise<boolean> {
  if (!secret()) return false;
  const [exp, mac] = ((await cookies()).get(HELPER_COOKIE)?.value ?? "").split(".");
  return !!exp && !!mac && Number(exp) > Date.now() && safeEqual(mac, sign(`helper:${exp}:${hash}`));
}

/* ---- the connectors (/api/mcp/<key>): the key is in the address, since the Claude app sends no password ---- */

export type Connector = "claude" | "muse";
/** Each assistant has its own key. To cut off Muse alone, change its label here: its old key stops working. */
const CONNECTORS: Record<Connector, string> = { claude: "mcp-connector", muse: "mcp-connector:muse" };

/** Changes only if AUTH_SECRET (or APP_PASSWORD, without it) changes; empty when neither is set. */
export function connectorKey(who: Connector): string {
  return secret() ? sign(CONNECTORS[who]) : "";
}

/** Whose key is it? null = nobody's. Muse fills the key into a template, so spaces, braces or quotes around it are ignored. */
export function connectorFor(candidate: string): Connector | null {
  const key = candidate.match(/[0-9a-f]{64}/)?.[0];
  if (!secret() || !key) return null;
  return (Object.keys(CONNECTORS) as Connector[]).find((who) => safeEqual(key, connectorKey(who))) ?? null;
}
