"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useData } from "./DataProvider";
import { BucketSections } from "./BucketSections";
import { EventRow } from "./Events";
import { GestureTip } from "./GestureTip";
import { QuickAdd } from "./QuickAdd";
import { TaskRow } from "./TaskRow";
import { cn } from "./ui";
import { isClosed, isRoutine } from "@/lib/constants";
import type { Space, Task } from "@/lib/types";

const byDate = (a: Task, b: Task) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9");
const newestFirst = (a: Task, b: Task) => (b.completed_at ?? b.due_date ?? "").localeCompare(a.completed_at ?? a.due_date ?? "");

/** A space's own page: the same order as "הכול", and under it what is already behind. */
export function TodoView({ space }: { space: Space }) {
  const { tasks, today, isTodo } = useData();
  const mine = tasks.filter((t) => t.space_id === space.id && !isRoutine(t));
  const open = mine.filter(isTodo);
  const events = mine.filter((t) => t.is_event && !isClosed(t.status) && (!t.due_date || t.due_date >= today)).sort(byDate);
  // a repeating task already done for this round: open, but nothing to do now
  const covered = mine.filter((t) => !t.is_event && !isClosed(t.status) && !isTodo(t)).sort(byDate);
  const done = mine.filter((t) => t.status === "done" && !t.is_event).sort(newestFirst);
  const notDone = mine.filter((t) => t.status === "not_done").sort(newestFirst);

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <QuickAdd spaceId={space.id} />
      <GestureTip />
      {events.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-1.5">
          <h2 className="px-3 pb-1 pt-2 text-xs font-medium text-muted">ביומן</h2>
          {events.map((t) => (
            <EventRow key={t.id} task={t} />
          ))}
        </section>
      )}
      <BucketSections tasks={open} />
      {!open.length && (
        <p className="rounded-2xl border border-line bg-surface py-10 text-center text-sm text-muted">
          {done.length ? "אין משימות פתוחות" : "אין כאן משימות עדיין. מוסיפים את הראשונה למעלה"}
        </p>
      )}
      <Behind title="בוצעו לתקופה הזו" tasks={covered} />
      <Behind title="הושלמו" tasks={done} />
      <Behind title="לא בוצעו" tasks={notDone} />
    </div>
  );
}

function Behind({ title, tasks }: { title: string; tasks: Task[] }) {
  const [open, setOpen] = useState(false);
  if (!tasks.length) return null;
  return (
    <section>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-11 w-full items-center gap-2 px-4 text-start text-sm font-medium text-muted">
        <ChevronDown size={16} className={cn("transition-transform", !open && "rotate-90")} aria-hidden />
        {title}
        <span className="tabular-nums">{tasks.length}</span>
      </button>
      {open && (
        <div className="rounded-2xl border border-line bg-surface p-1.5">
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} />
          ))}
        </div>
      )}
    </section>
  );
}
