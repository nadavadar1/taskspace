import { NextResponse } from "next/server";
import { guarded, readJson } from "@/lib/api";
import { createTask } from "@/lib/store";
import { fromClaude, markSeen } from "@/lib/telegram";

export const POST = guarded(async (req) => {
  const body = await readJson(req);
  const spaceId = Number(body.space_id);
  if (!Number.isInteger(spaceId)) return NextResponse.json({ error: "מרחב חסר" }, { status: 400 });
  const task = await createTask({
    space_id: spaceId,
    title: String(body.title ?? ""),
    description: typeof body.description === "string" ? body.description : "",
    priority: typeof body.priority === "string" ? body.priority : undefined,
    status: typeof body.status === "string" ? body.status : undefined,
    due_date: typeof body.due_date === "string" ? body.due_date : null,
    due_time: typeof body.due_time === "string" ? body.due_time : null,
    end_time: typeof body.end_time === "string" ? body.end_time : null,
    leave_min: typeof body.leave_min === "number" ? body.leave_min : null,
    status_note: typeof body.status_note === "string" ? body.status_note : undefined,
    checklist: Array.isArray(body.checklist) ? body.checklist : undefined,
    recurrence: typeof body.recurrence === "string" ? body.recurrence : undefined,
    recurrence_n: typeof body.recurrence_n === "number" ? body.recurrence_n : null,
    is_event: body.is_event === true,
    position: typeof body.position === "number" ? body.position : undefined,
  });
  if (!fromClaude(req)) await markSeen([task.id]);
  return NextResponse.json({ task });
});
