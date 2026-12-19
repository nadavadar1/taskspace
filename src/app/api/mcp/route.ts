import { NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import { connectorKey } from "@/lib/auth";
import { POST as answer } from "./[key]/route";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** The same connector for an assistant that sends the key as "Authorization: Bearer <key>" and not in the address. */
export const POST = (req: Request) =>
  answer(req, { params: Promise.resolve({ key: (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "") }) });

/** For the owner only: the address to paste into the Claude app as a custom connector, or with ?for=muse, into Muse. */
export const GET = guarded(async (req) =>
  NextResponse.json({
    url: `${new URL(req.url).origin}/api/mcp/${connectorKey(new URL(req.url).searchParams.get("for") === "muse" ? "muse" : "claude")}`,
  }),
);
