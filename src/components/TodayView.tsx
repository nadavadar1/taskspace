"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronLeft, Clock, Shuffle, Pencil, Play, Plus, Star, Sun } from "lucide-react";
import { useData } from "./DataProvider";
import { ClaudeOpener } from "./ClaudeChip";
import { MorningRitual } from "./MorningRitual";
import { SuggestPlan } from "./SuggestPlan";
import { RoutineCard, routinesNow } from "./RoutineCard";
import { TaskExtras } from "./TaskCard";
import { TaskRow } from "./TaskRow";
import { cn, useMounted, useNowHM } from "./ui";
import { byClock, nowTask } from "@/lib/day-plan";
import { isMoment } from "@/lib/focus";
import { DAY_MAX, suggestPlan } from "@/lib/suggest";
import { HE_DAYS, addDays, dayOfWeek, formatLong, formatShort, shiftTime, todayISO } from "@/lib/dates";
import type { Space, Task } from "@/lib/types";

const count = (n: number) => (n === 1 ? "משימה אחת" : `${n} משימות`);

/** "היום": what to do now, and what is left of the day. Every task is on the page once. */
export function TodayView() {
  const { spaces, tasks, today, isTodo, patchTask, toast, openNewTask, openSpaceDialog } = useData();
  const nowHM = useNowHM();
  const [planning, setPlanning] = useState(false);
  const [skipped, skip] = useSkipped(today);
  const spaceById = useMemo(() => new Map(spaces.map((s) => [s.id, s])), [spaces]);

  const open = useMemo(() => tasks.filter((t) => isTodo(t) && t.status !== "on_hold"), [tasks, isTodo]);
  const overdue = open.filter((t) => t.due_date && t.due_date < today).sort((a, b) => a.due_date!.localeCompare(b.due_date!));
  const todays = open.filter((t) => t.due_date === today).sort(byClock);
  const events = tasks.filter((t) => t.is_event && t.due_date === today && t.status !== "done").sort(byClock);
  const done = tasks.filter(
    (t) => !t.is_event && t.status === "done" && t.completed_at && todayISO(new Date(t.completed_at)) === today,
  );
  const routines = useMemo(() => routinesNow(tasks, nowHM), [tasks, nowHM]);

  const now = nowHM ? nowTask(todays, nowHM, (t) => skipped.includes(skipKey(t))) : null;
  const rest = todays.filter((t) => t.id !== now?.task.id);
  const timed = rest.filter((t) => t.due_time);
  const anytime = rest.filter((t) => !t.due_time);
  const row = (t: Task) => <TaskRow key={t.id} task={t} space={spaceById.get(t.space_id)} showSpace clock />;

  /** move many at once; "ביטול" puts every old date back */
  function moveAll(list: Task[], to: string, message: string) {
    const moved = list.map((t) => ({ id: t.id, was: t.due_date }));
    for (const m of moved) void patchTask(m.id, { due_date: to });
    toast(message, {
      action: { label: "ביטול", run: () => moved.forEach((m) => void patchTask(m.id, { due_date: m.was })) },
    });
  }

  if (!spaces.length)
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="mb-1 text-lg font-medium">אין עדיין תחומים</p>
        <p className="mb-5 text-sm text-muted">תחום הוא נושא בחיים: בית, עבודה, לימודים. כל משימה שייכת לאחד.</p>
        <button onClick={() => openSpaceDialog({ mode: "new" })} className="h-11 rounded-xl bg-primary px-5 text-sm font-medium text-white">
          יצירת תחום
        </button>
      </div>
    );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
      <div className="min-w-0">
        <header className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold sm:text-2xl">{formatLong(today)}</h1>
            <p className="mt-0.5 text-sm tabular-nums text-muted">
              {todays.length ? `נשארו ${count(todays.length)}` : "אין עוד משימות להיום"}
              {done.length > 0 && ` · ${done.length} בוצעו`}
            </p>
          </div>
          <button
            onClick={() => setPlanning(true)}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium transition-colors hover:bg-slate-50 active:bg-slate-100"
          >
            <Sun size={16} className="text-muted" aria-hidden />
            לתכנן את היום
          </button>
        </header>
        <Progress done={done.length} left={todays.length} />

        <DayNote />
        <RoutineCard routines={routines} />

        {overdue.length > 0 && (
          <Leftovers
            tasks={overdue}
            render={(t) => <TaskRow key={t.id} task={t} space={spaceById.get(t.space_id)} showSpace />}
            onToday={() => moveAll(overdue, today, `${count(overdue.length)} עברו להיום`)}
            onTomorrow={() => moveAll(overdue, addDays(today, 1), `${count(overdue.length)} עברו למחר`)}
          />
        )}

        {now && <NowCard key={now.task.id} task={now.task} past={now.past} nowHM={nowHM} space={spaceById.get(now.task.space_id)} onSkip={() => skip(now.task)} />}

        {(rest.length > 0 || events.length > 0) && (
          <section className="mb-4 overflow-hidden rounded-2xl border border-line bg-surface p-1.5" aria-label="שאר היום">
            {events.length > 0 && <Group title="ביומן">{events.map(row)}</Group>}
            {timed.length > 0 && <Group title="לפי שעה">{timed.map(row)}</Group>}
            {anytime.length > 0 && <Group title={timed.length || events.length ? "מתי שנוח" : now ? "אחר כך" : "היום"}>{anytime.map(row)}</Group>}
          </section>
        )}

        {!todays.length && nowHM !== "" && (
          <section className="mb-4 rounded-2xl border border-line bg-surface px-4 py-8 text-center">
            <p className="font-medium">{done.length ? "היום סגור" : "היום עוד ריק"}</p>
            <div className="mt-3 flex justify-center gap-2">
              <button onClick={() => openNewTask({ due_date: today })} className="flex h-11 items-center gap-1.5 rounded-xl border border-line px-4 text-sm font-medium transition-colors active:bg-slate-100">
                <Plus size={16} aria-hidden />
                משימה להיום
              </button>
              <Link href="/all" className="flex h-11 items-center rounded-xl px-4 text-sm font-medium text-primary">
                לבחור מהרשימה
              </Link>
            </div>
          </section>
        )}

        {nowHM >= "19:00" && todays.length > 0 && (
          <section className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4" data-evening>
            <p className="min-w-0 flex-1 text-sm">
              <span className="block font-medium">סוגרים את היום?</span>
              <span className="text-muted">מה שלא הספקת עובר למחר, כולל מה שיש לו שעה.</span>
            </p>
            <button
              onClick={() => moveAll(todays, addDays(today, 1), `${count(todays.length)} עברו למחר`)}
              className="h-11 shrink-0 rounded-xl border border-line px-4 text-sm font-medium transition-colors active:bg-slate-100"
            >
              להעביר {todays.length} למחר
            </button>
          </section>
        )}

        {done.length > 0 && <DoneToday tasks={done} />}
      </div>

      <ComingDays open={open} spaceById={spaceById} />
      {planning && <MorningRitual open onClose={() => setPlanning(false)} />}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="px-3 pb-1 pt-2 text-xs font-medium text-muted">{title}</h2>
      {children}
    </div>
  );
}

function Progress({ done, left }: { done: number; left: number }) {
  if (!done && !left) return null;
  return (
    <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`${done} מתוך ${done + left} בוצעו היום`}>
      <div
        className="h-full w-full origin-right rounded-full bg-emerald-500 transition-transform duration-300 motion-reduce:transition-none"
        style={{ transform: `scaleX(${done / (done + left)})` }}
      />
    </div>
  );
}

const SKIP_KEY = "checkin-seen";
const skipKey = (t: Task) => `${t.id} ${t.due_date} ${t.due_time}`;

/** Timed tasks waved away with "לא עכשיו": kept on this device, for today only. */
function useSkipped(today: string): [string[], (t: Task) => void] {
  const [seen, setSeen] = useState<string[]>([]);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(SKIP_KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after mount (no localStorage on the server)
      if (Array.isArray(v)) setSeen(v.filter((k) => typeof k === "string" && k.includes(today)));
    } catch {}
  }, [today]);
  return [
    seen,
    (t) => {
      const next = [...seen, skipKey(t)];
      setSeen(next);
      try {
        localStorage.setItem(SKIP_KEY, JSON.stringify(next));
      } catch {}
    },
  ];
}

const mins = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const plus = (time: string, n: number) => shiftTime(time, Math.min(n, 23 * 60 + 59 - mins(time)));

/** The one thing to look at. When its time is already over, it asks whether it happened instead. */
function NowCard({ task, past, nowHM, space, onSkip }: { task: Task; past: boolean; nowHM: string; space?: Space; onSkip: () => void }) {
  const { patchTask, openTask, toast } = useData();
  const color = space?.color ?? "#6366f1";
  const btn = "flex h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-medium transition-[background-color,transform] active:scale-[0.98]";

  function later() {
    const from = task.due_time!;
    const at = plus(nowHM > from ? nowHM : from, 30);
    // a slot keeps its length: 19:30 עד 20:00 moved to 20:10 ends at 20:40
    void patchTask(task.id, { due_time: at, end_time: task.end_time ? plus(task.end_time, mins(at) - mins(from)) : null });
  }
  function notToday() {
    const was = task.due_date;
    void patchTask(task.id, { due_date: addDays(was!, 1) });
    toast("עברה למחר", { action: { label: "ביטול", run: () => void patchTask(task.id, { due_date: was }) } });
  }

  return (
    <section className="mb-4 overflow-hidden rounded-2xl border border-line bg-surface p-4 sm:p-5" data-now={past ? "past" : "now"}>
      <div className="mb-2 flex items-center gap-2 text-sm text-muted">
        <span className="font-medium text-ink">{past ? "בוצע?" : task.due_time && task.due_time > nowHM ? "עוד מעט" : "עכשיו"}</span>
        {task.due_time && (
          <span className="tabular-nums">
            {task.due_time}
            {task.end_time && ` עד ${task.end_time}`}
          </span>
        )}
        <span className="ms-auto inline-flex items-center gap-1.5 text-xs">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
          {space?.name}
        </span>
      </div>
      <button onClick={() => openTask(task.id)} className="block w-full text-start">
        <span className="block text-xl font-semibold leading-snug">{task.title}</span>
        {!past && task.description && <span className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{task.description}</span>}
      </button>
      {!past && (
        <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
          <TaskExtras task={task} />
        </div>
      )}
      {!past && (
        <div className="mt-3 empty:hidden">
          <ClaudeOpener task={task} />
        </div>
      )}
      <div className={cn("mt-4 gap-2 sm:flex", past ? "grid grid-cols-2" : "flex flex-wrap")}>
        <button onClick={() => patchTask(task.id, { status: "done" })} className={cn(btn, "min-w-28 bg-primary text-white hover:bg-indigo-600")}>
          <Check size={17} aria-hidden />
          סיימתי
        </button>
        {past && (
          <button onClick={later} className={cn(btn, "border border-line hover:bg-slate-50")}>
            <Clock size={15} aria-hidden />
            עוד 30 דק׳
          </button>
        )}
        {!past && !isMoment(task) && (
          <Link href={`/focus?task=${task.id}&start=15`} className={cn(btn, "border border-line hover:bg-slate-50")}>
            <Play size={15} aria-hidden />
            15 דקות
          </Link>
        )}
        <button onClick={notToday} className={cn(btn, "border border-line hover:bg-slate-50")}>
          למחר
        </button>
        {past && (
          <button onClick={onSkip} className={cn(btn, "text-muted hover:bg-slate-50")}>
            לא עכשיו
          </button>
        )}
      </div>
    </section>
  );
}

/** One short line, written by the user (or by Claude when planning the day): what matters most today. */
function DayNote() {
  const { settings, today, setDayNote } = useData();
  const note = settings.day_note?.date === today ? settings.day_note.text : "";
  const [draft, setDraft] = useState<string | null>(null);

  if (draft !== null)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setDayNote(draft);
          setDraft(null);
        }}
        className="mb-4 rounded-2xl border border-line bg-surface p-3"
      >
        <label htmlFor="day-note" className="mb-1.5 block text-sm font-medium">
          מה הכי חשוב היום?
        </label>
        <textarea
          id="day-note"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={2}
          placeholder="שורה אחת. אם רק זה יקרה, היום הצליח"
          className="w-full resize-none rounded-xl border border-line bg-surface p-3 text-base outline-none focus:border-primary"
        />
        <div className="mt-2 flex gap-2">
          <button className="h-11 rounded-xl bg-primary px-5 text-sm font-medium text-white">שמירה</button>
          <button type="button" onClick={() => setDraft(null)} className="h-11 rounded-xl px-4 text-sm font-medium text-muted">
            ביטול
          </button>
        </div>
      </form>
    );

  if (!note) return null; // it is asked in "לתכנן את היום"; an empty box here is one more thing to read
  return (
    <button onClick={() => setDraft(note)} className="mb-4 flex w-full items-start gap-2.5 rounded-2xl border border-line bg-surface p-4 text-start" data-day-note>
      <Star size={17} className="mt-0.5 shrink-0 fill-amber-400 text-amber-500" aria-hidden />
      <span className="min-w-0 flex-1 whitespace-pre-line text-[15px] font-medium leading-relaxed">{note}</span>
      <Pencil size={14} className="mt-1 shrink-0 text-muted" aria-label="עריכה" />
    </button>
  );
}

function Leftovers({
  tasks,
  render,
  onToday,
  onTomorrow,
}: {
  tasks: Task[];
  render: (t: Task) => React.ReactNode;
  onToday: () => void;
  onTomorrow: () => void;
}) {
  const [open, setOpen] = useState(false);
  const btn = "h-11 justify-center rounded-xl border border-line px-2 text-sm sm:px-4 font-medium transition-colors hover:bg-slate-50 active:bg-slate-100";
  return (
    <section className="mb-4 rounded-2xl border border-line bg-surface p-4" data-leftovers>
      <p className="font-medium">{tasks.length === 1 ? "משימה אחת נשארה מימים קודמים" : `${tasks.length} משימות נשארו מימים קודמים`}</p>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:flex">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className={cn(btn, "flex items-center gap-1")}>
          {open ? "לסגור" : "לפתוח"}
          <ChevronDown size={15} className={cn("transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        <button onClick={onToday} className={btn}>
          הכול להיום
        </button>
        <button onClick={onTomorrow} className={btn}>
          הכול למחר
        </button>
      </div>
      {open && <div className="-mx-2.5 mt-2">{tasks.map(render)}</div>}
    </section>
  );
}

function DoneToday({ tasks }: { tasks: Task[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="mb-4 overflow-hidden rounded-2xl border border-line bg-surface" data-done-today>
      <button onClick={() => setOpen((o) => !o)} className="flex min-h-13 w-full items-center gap-3 px-4 text-start" aria-expanded={open}>
        <span className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
          <Check size={13} strokeWidth={3} aria-hidden />
        </span>
        <span className="flex-1 font-medium">{tasks.length === 1 ? "משימה אחת בוצעה היום" : `${tasks.length} בוצעו היום`}</span>
        <ChevronDown size={17} className={cn("text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && <div className="px-1.5 pb-1.5">{tasks.map((t) => <TaskRow key={t.id} task={t} clock />)}</div>}
    </section>
  );
}

/** From tomorrow on: the next days, folded on a phone, so a glance ahead never repeats today. */
function ComingDays({ open, spaceById }: { open: Task[]; spaceById: Map<number, Space> }) {
  const { today, tasks, isTodo } = useData();
  const mounted = useMounted();
  const [shown, setShown] = useState<string | null>(null);
  const total = tasks.filter(isTodo).length;
  const [suggesting, setSuggesting] = useState(false);
  const { moves, days, before } = useMemo(() => suggestPlan(tasks.filter(isTodo), tasks.filter((t) => t.is_event), today), [tasks, isTodo, today]);
  const full = days.findIndex((_, i) => i < 6 && before[i] > DAY_MAX);
  return (
    <>
    <aside className="mb-6 lg:sticky lg:top-20" aria-label="הימים הקרובים">
      <h2 className="mb-2 px-1 text-sm font-medium text-muted">הימים הקרובים</h2>
      {moves.length > 0 && (
        <button
          onClick={() => setSuggesting(true)}
          className="mb-2 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 text-start transition-colors hover:bg-slate-50 active:bg-slate-100"
        >
          <Shuffle size={18} className="shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-medium">הצעה לסדר</span>
            <span className="text-xs tabular-nums text-muted">
              {full >= 0
                ? `${full === 0 ? "מחר" : `ביום ${HE_DAYS[dayOfWeek(days[full])]}`} ${before[full]} דברים. אפשר לפזר`
                : `${count(moves.length)} בלי תאריך, ויש להן מקום`}
            </span>
          </span>
          <ChevronLeft size={17} className="text-muted" aria-hidden />
        </button>
      )}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {Array.from({ length: 6 }, (_, i) => addDays(today, i + 1)).map((d, i) => {
          const list = [...tasks.filter((t) => t.is_event && t.due_date === d), ...open.filter((t) => t.due_date === d)].sort(byClock);
          const on = shown === d;
          return (
            <div key={d} className="border-b border-line last:border-b-0">
              <button
                onClick={() => setShown(on ? null : d)}
                disabled={!list.length}
                aria-expanded={on}
                className="flex min-h-12 w-full items-center gap-3 px-4 text-start text-sm transition-colors enabled:hover:bg-slate-50"
              >
                <span className="w-14 shrink-0 font-medium">{i === 0 ? "מחר" : HE_DAYS[dayOfWeek(d)]}</span>
                <span className="w-10 shrink-0 text-xs tabular-nums text-muted">{formatShort(d)}</span>
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1" aria-hidden>
                  {list.slice(0, 12).map((t) => (
                    <span key={t.id} className="h-2 w-2 rounded-full" style={{ backgroundColor: spaceById.get(t.space_id)?.color }} />
                  ))}
                </span>
                <span className={cn("tabular-nums", list.length > DAY_MAX ? "font-medium text-amber-600" : "text-muted")}>{list.length || "פנוי"}</span>
                {list.length > 0 && <ChevronDown size={16} className={cn("text-muted transition-transform", on && "rotate-180")} aria-hidden />}
              </button>
              {on && (
                <div className="px-1.5 pb-1.5">
                  {list.map((t) => (
                    <TaskRow key={t.id} task={t} space={spaceById.get(t.space_id)} showSpace clock />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {mounted && (
        <Link href="/all" className="mt-2 flex h-12 items-center justify-between rounded-2xl px-4 text-sm font-medium text-primary transition-colors hover:bg-primary-soft">
          <span className="tabular-nums">כל {total} המשימות במקום אחד</span>
          <ChevronLeft size={17} aria-hidden />
        </Link>
      )}
    </aside>
    {/* outside the sticky column, which would trap the window under the header */}
    {suggesting && <SuggestPlan onClose={() => setSuggesting(false)} />}
    </>
  );
}
