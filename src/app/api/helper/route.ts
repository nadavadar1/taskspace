import { NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import { HELPER_USER, createHelperAccess, helperAccess, helperLog, revokeHelperAccess } from "@/lib/helper";

export const dynamic = "force-dynamic";

/** For the owner only: is the outside assistant let in, and what has it changed. */
export const GET = guarded(async () => {
  const [access, log] = await Promise.all([helperAccess(), helperLog()]);
  return NextResponse.json({ created: access?.created ?? null, log: log.slice(0, 50) });
});

/** A new password, shown this one time. */
export const POST = guarded(async (req) => {
  const password = await createHelperAccess();
  return NextResponse.json({ url: `${new URL(req.url).origin}/helper`, username: HELPER_USER, password });
});

export const DELETE = guarded(async () => {
  await revokeHelperAccess();
  return NextResponse.json({ ok: true });
});
