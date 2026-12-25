"use client";

import Link from "next/link";
import { Fragment, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ListChecks, Plus, X } from "lucide-react";
import { useData } from "./DataProvider";
import { TaskRow } from "./TaskRow";
import { WeeklyReview } from "./WeeklyReview";
import { cn } from "./ui";
import { BUCKETS, bucketOf, claudeOpener, type Bucket } from "@/lib/all-tasks";
import { PRIORITY_MAP, isRoutine, isClosed } from "@/lib/constants";
import { relativeLabel } from "@/lib/dates";
import type { Task } from "@/lib/types";

const WHERE = [
  { key: "all", label: "הכול" },
  { key: "me", label: "אני בעצמי" },
  { key: "claude", label: "ב-Claude" },
] as const;
type Where = (typeof WHERE)[number]["key"];

/** "הכול": every open task, once. The map on top says how many and where; tapping it narrows the list below. */
export function AllTasks() {
  const { tasks, spaces, today, isTodo, openSpaceDialog } = useData();
  const [where, setWhere] = useState<Where>("all");
  const [spaceId, setSpaceId] = useState<number | null>(null);
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [flipped, setFlipped] = useState<Bucket[]>([]); // sections the user opened or closed by hand
  const [reviewing, setReviewing] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const all = useMemo(
    () =>
      tasks
        .filter(isTodo)
        .map((task) => ({ task, bucket: bucketOf(task, today), claude: claudeOpener(task) !== null }))
        .sort(
          (a, b) =>
            (a.task.due_date ?? "9").localeCompare(b.task.due_date ?? "9") ||
            (a.task.due_time ?? "99").localeCompare(b.task.due_time ?? "99") ||
            PRIORITY_MAP[a.task.priority].rank - PRIORITY_MAP[b.task.priority].rank ||
            a.task.id - b.task.id,
        ),
    [tasks, isTodo, today],
  );
  const byWhere = (w: Where) => all.filter((x) => w === "all" || x.claude === (w === "claude"));
  const counted = byWhere(where);
  const shown = counted.filter((x) => (spaceId === null || x.task.space_id === spaceId) && (bucket === null || x.bucket === bucket));
  const filtered = spaceId !== null || bucket !== null;
  const space = spaces.find((s) => s.id === spaceId);
  const undated = all.filter((x) => x.bucket === "someday").length;
  const events = tasks.filter((t) => t.is_event && !isClosed(t.status) && t.due_date && t.due_date >= today).length;
  const routines = tasks.filter((t) => isRoutine(t) && !isClosed(t.status)).length;

  function pick(s: number | null, b: Bucket | null) {
    const same = s === spaceId && b === bucket; // a second tap on the same place shows everything again
    setSpaceId(same ? null : s);
    setBucket(same ? null : b);
    setFlipped([]);
    // on a phone the list is under the map: bring the answer to the tap into view
    if (!same && (s !== null || b !== null) && !window.matchMedia("(min-width: 1024px)").matches)
      requestAnimationFrame(() => listRef.current?.scrollIntoView({ block: "start" }));
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-8">
      <header className="lg:col-span-2">
        <h1 className="text-xl font-semibold tabular-nums sm:text-2xl">{all.length} משימות פתוחות</h1>
        <p className="mt-0.5 text-sm text-muted">כל מה שפתוח נמצא כאן, כל משימה פעם אחת</p>
      </header>

      <div className="min-w-0 space-y-3 lg:sticky lg:top-20 lg:order-2">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/60 p-1" role="group" aria-label="איפה עושים את זה">
          {WHERE.map((w) => (
            <button
              key={w.key}
              aria-pressed={where === w.key}
              onClick={() => setWhere(w.key)}
              className={cn(
                "h-10 rounded-lg text-sm font-medium tabular-nums transition-colors",
                where === w.key ? "bg-surface text-ink shadow-soft" : "text-slate-600",
              )}
            >
              <bdi>{w.label}</bdi> <span className="text-xs text-muted">{byWhere(w.key).length}</span>
            </button>
          ))}
        </div>

        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <table className="w-full table-fixed text-center text-sm tabular-nums">
            <caption className="sr-only">כמה משימות פתוחות יש בכל תחום ולמתי. לחיצה על מספר מציגה רק אותן</caption>
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="w-[29%] ps-3 sm:ps-4 text-start font-medium">תחום</th>
                {BUCKETS.map((b) => (
                  <th key={b.key} className="p-0 font-medium" scope="col">
                    <button
                      onClick={() => pick(null, b.key)}
                      aria-pressed={bucket === b.key && spaceId === null}
                      className={cn("h-11 w-full leading-tight transition-colors hover:bg-slate-50", bucket === b.key && "text-primary")}
                    >
                      {b.label}
                    </button>
                  </th>
                ))}
                <th className="pe-1 font-medium" scope="col">
                  סה״כ
                </th>
              </tr>
            </thead>
            <tbody>
              {spaces.map((s) => {
                const mine = counted.filter((x) => x.task.space_id === s.id);
                const on = spaceId === s.id;
                return (
                  <tr key={s.id} className={cn("border-b border-line last:border-b-0", on && bucket === null && "bg-primary-soft")}>
                    <th scope="row" className="p-0 text-start font-medium">
                      <button
                        onClick={() => pick(s.id, null)}
                        aria-pressed={on && bucket === null}
                        className="flex min-h-11 w-full items-center gap-1.5 py-1 ps-3 sm:gap-2 sm:ps-4 text-start leading-tight transition-colors hover:bg-slate-50"
                      >
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
                        <span className="min-w-0 break-words">{s.name}</span>
                      </button>
                    </th>
                    {BUCKETS.map((b) => {
                      const n = mine.filter((x) => x.bucket === b.key).length;
                      const chosen = on && bucket === b.key;
                      return (
                        <td key={b.key} className="p-0.5">
                          {n > 0 && (
                            <button
                              onClick={() => pick(s.id, b.key)}
                              aria-pressed={chosen}
                              aria-label={`${s.name}, ${b.label}: ${n}`}
                              className={cn(
                                "h-10 w-full rounded-lg transition-colors",
                                chosen ? "bg-primary font-medium text-white" : "hover:bg-slate-100 active:bg-slate-100",
                              )}
                            >
                              {n}
                            </button>
                          )}
                        </td>
                      );
                    })}
                    <td className="pe-1 text-muted">{mine.length}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-line bg-surface-2 text-xs text-muted">
                <th scope="row" className="h-9 ps-3 sm:ps-4 text-start font-medium">
                  סה״כ
                </th>
                {BUCKETS.map((b) => (
                  <td key={b.key}>{counted.filter((x) => x.bucket === b.key).length}</td>
                ))}
                <td className="pe-1 font-medium text-ink" data-total>
                  {counted.length}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {undated > 0 && (
          <button
            onClick={() => setReviewing(true)}
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 text-start transition-colors hover:bg-slate-50 active:bg-slate-100"
          >
            <ListChecks size={19} className="shrink-0 text-primary" aria-hidden />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-medium tabular-nums">לעבור על {undated} בלי תאריך</span>
              <span className="text-xs text-muted">אחת אחת, ארבע תשובות. אפשר לעצור באמצע</span>
            </span>
            <ChevronLeft size={17} className="text-muted" aria-hidden />
          </button>
        )}
        <div className="hidden lg:block">
          <NotCounted events={events} routines={routines} onNew={() => openSpaceDialog({ mode: "new" })} />
        </div>
      </div>

      <div ref={listRef} className="min-w-0 scroll-mt-[calc(4.5rem+env(safe-area-inset-top))] space-y-3 lg:order-1">
        {filtered && (
          <div className="flex min-h-11 flex-wrap items-center gap-2 text-sm" role="status">
            <span className="tabular-nums">
              {[space?.name, BUCKETS.find((b) => b.key === bucket)?.label].filter(Boolean).join(" · ")}: {shown.length} מתוך {all.length}
            </span>
            <button
              onClick={() => pick(null, null)}
              className="flex h-10 items-center gap-1 rounded-lg px-3 font-medium text-primary transition-colors hover:bg-primary-soft"
            >
              <X size={15} aria-hidden />
              להציג הכול
            </button>
            {space && (
              <Link href={`/space/${space.id}`} className="ms-auto flex h-10 items-center gap-1 rounded-lg px-3 font-medium text-primary transition-colors hover:bg-primary-soft">
                לדף התחום
                <ChevronLeft size={15} aria-hidden />
              </Link>
            )}
          </div>
        )}

        {BUCKETS.map((b) => {
          const list = shown.filter((x) => x.bucket === b.key);
          if (!list.length) return null;
          const open = (filtered || b.key === "today" || b.key === "week") !== flipped.includes(b.key);
          // today and this week are read by day: the day is a heading once, and the rows show only the time
          const byDay = b.key === "week";
          const row = (t: Task, i: number) => (
            <Fragment key={t.id}>
              {byDay && t.due_date !== list[i - 1]?.task.due_date && (
                <h3 className="px-3 pb-1 pt-3 text-xs font-medium text-muted">{relativeLabel(t.due_date!, today)}</h3>
              )}
              <TaskRow
                task={t}
                space={spaces.find((s) => s.id === t.space_id)}
                showSpace={spaceId === null}
                clock={byDay || t.due_date === today}
              />
            </Fragment>
          );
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
              {open && <div className="px-1.5 pb-1.5">{list.map((x, i) => row(x.task, i))}</div>}
            </section>
          );
        })}
        {!shown.length && <p className="rounded-2xl border border-line bg-surface py-10 text-center text-sm text-muted">אין כאן משימות פתוחות</p>}
        <div className="lg:hidden">
          <NotCounted events={events} routines={routines} onNew={() => openSpaceDialog({ mode: "new" })} />
        </div>
      </div>

      {reviewing && <WeeklyReview onClose={() => setReviewing(false)} />}
    </div>
  );
}

/** What the total leaves out, said out loud, so the number can be trusted. */
function NotCounted({ events, routines, onNew }: { events: number; routines: number; onNew: () => void }) {
  return (
    <div className="px-1 text-xs leading-relaxed text-muted">
      לא נספרים: {events} אירועים ביומן{routines > 0 && `, ${routines} שגרות`}, ומשימה חוזרת שכבר בוצעה לתקופה הזו.
      <button onClick={onNew} className="mt-1 flex h-11 items-center gap-1 text-sm font-medium text-primary">
        <Plus size={15} aria-hidden />
        תחום חדש
      </button>
    </div>
  );
}
