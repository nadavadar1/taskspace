import { NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import { connectorKey } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** For the owner only: the address to paste into the Claude app as a custom connector, or with ?for=muse, into Muse. */
export const GET = guarded(async (req) =>
  NextResponse.json({
    url: `${new URL(req.url).origin}/api/mcp/${connectorKey(new URL(req.url).searchParams.get("for") === "muse" ? "muse" : "claude")}`,
  }),
);
