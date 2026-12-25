"use client";

import { Fragment, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useData } from "./DataProvider";
import { TaskRow } from "./TaskRow";
import { cn } from "./ui";
import { BUCKETS, bucketOf, type Bucket } from "@/lib/all-tasks";
import { PRIORITY_MAP } from "@/lib/constants";
import { relativeLabel } from "@/lib/dates";
import type { Task } from "@/lib/types";

const byDue = (a: Task, b: Task) =>
  (a.due_date ?? "9").localeCompare(b.due_date ?? "9") ||
  (a.due_time ?? "99").localeCompare(b.due_time ?? "99") ||
  PRIORITY_MAP[a.priority].rank - PRIORITY_MAP[b.priority].rank ||
  a.id - b.id;

/** Open tasks by when: today, this week (by day), later, undated, waiting. The same order on "הכול" and on a space's page. */
export function BucketSections({ tasks, showSpace, allOpen }: { tasks: Task[]; showSpace?: boolean; allOpen?: boolean }) {
  const { spaces, today } = useData();
  const [flipped, setFlipped] = useState<Bucket[]>([]); // sections the user opened or closed by hand
  const sorted = [...tasks].sort(byDue);
  return (
    <div className="space-y-3">
      {BUCKETS.map((b) => {
        const list = sorted.filter((t) => bucketOf(t, today) === b.key);
        if (!list.length) return null;
        const open = (allOpen || b.key === "today" || b.key === "week") !== flipped.includes(b.key);
        // the week is read by day: the day is a heading once, and the rows show only the time
        const byDay = b.key === "week";
        return (
          <section key={b.key} className="overflow-hidden rounded-2xl border border-line bg-surface" data-bucket={b.key}>
            <button
              onClick={() => setFlipped((f) => (f.includes(b.key) ? f.filter((k) => k !== b.key) : [...f, b.key]))}
              aria-expanded={open}
              className="flex min-h-13 w-full items-center gap-2 px-4 text-start transition-colors hover:bg-slate-50"
            >
              <h2 className="font-medium">{b.label}</h2>
              <span className="text-sm tabular-nums text-muted">{list.length}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-muted">{b.hint}</span>
              <ChevronDown size={17} className={cn("shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
            </button>
            {open && (
              <div className="px-1.5 pb-1.5">
                {list.map((t, i) => (
                  <Fragment key={t.id}>
                    {byDay && t.due_date !== list[i - 1]?.due_date && (
                      <h3 className="px-3 pb-1 pt-3 text-xs font-medium text-muted">{relativeLabel(t.due_date!, today)}</h3>
                    )}
                    <TaskRow
                      task={t}
                      space={spaces.find((s) => s.id === t.space_id)}
                      showSpace={showSpace}
                      clock={byDay || t.due_date === today}
                    />
                  </Fragment>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
