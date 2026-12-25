"use client";

import { X } from "lucide-react";
import { useData } from "./DataProvider";
import { Swipeable } from "./Swipe";
import { CoveredPill, HabitDots, useCovered } from "./Recurring";
import { EventRow } from "./Events";
import { relativeLabel } from "@/lib/dates";
import { ClaudeMark } from "./ClaudeChip";
import { DueLabel, TaskExtras } from "./TaskCard";
import { PriorityBadge, StatusIcon, cn } from "./ui";
import { PRIORITY_MAP, STATUS_MAP, isClosed } from "@/lib/constants";
import type { Space, Task } from "@/lib/types";

/** A round tick: one tap marks the task done (and a second tap re-opens it). Big enough for a thumb. */
export function DoneCircle({ task, size = 24 }: { task: Task; size?: number }) {
  const { patchTask, toast, today } = useData();
  const covered = useCovered(task);
  const done = task.status === "done";
  // only what is really urgent gets a colour; a list where every ring is yellow says nothing
  const color = task.priority === "high" || task.priority === "urgent" ? PRIORITY_MAP[task.priority].color : "#94a3b8";
  if (covered) {
    // a repeating task already done for this round: a soft green tick; tapping it doesn't silently do the next round
    return (
      <button
        type="button"
        data-no-swipe
        onClick={(e) => {
          e.stopPropagation();
          // locked on purpose: doing it again is possible only from inside the task, never by a stray tap
          toast(`✓ כבר ביצעת את זה. הפעם הבאה: ${task.due_date ? relativeLabel(task.due_date, today) : "בקרוב"}`);
        }}
        className="-m-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90"
        aria-label={`"${task.title}" כבר בוצע לתקופה הזו`}
        data-covered
      >
        <span
          className="flex items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_0_3px] shadow-emerald-100"
          style={{ width: size, height: size }}
        >
          <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 12 12" fill="none" aria-hidden>
            <path d="M2.5 6.2l2.2 2.2L9.5 3.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
    );
  }
  if (task.status === "not_done") {
    return (
      <span className="flex h-11 w-11 shrink-0 items-center justify-center" aria-hidden>
        <StatusIcon status="not_done" size={size - 2} />
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void patchTask(task.id, { status: done ? "new" : "done" });
      }}
      data-no-swipe
      className="-m-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90"
      aria-label={done ? "החזרה למשימות פתוחות" : `סימון "${task.title}" כהושלמה`}
    >
      <span
        className="flex items-center justify-center rounded-full border-2 transition"
        style={{
          width: size,
          height: size,
          borderColor: done ? STATUS_MAP.done.color : color,
          backgroundColor: done ? STATUS_MAP.done.color : "transparent",
        }}
      >
        {done ? (
          <svg className="anim-check" width={size * 0.5} height={size * 0.5} viewBox="0 0 12 12" fill="none" aria-hidden>
            <path d="M2.5 6.2l2.2 2.2L9.5 3.6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : task.status === "in_progress" ? (
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_MAP.in_progress.color }} />
        ) : null}
      </span>
    </button>
  );
}

/**
 * One line per task: a tick, the title, and on the far side when it is due. Under the title only what helps to
 * place it (space, Claude, steps). The details open on tap: lists that repeat them become walls of text.
 */
export function TaskRow({
  task,
  space,
  showSpace,
  showPriority,
  clock,
}: {
  task: Task;
  space?: Space;
  showSpace?: boolean;
  showPriority?: boolean;
  /** in the day plan the date is known, so only the time is shown */
  clock?: boolean;
}) {
  const { today, openTask, patchTask, deleteWithUndo, openActions } = useData();
  const closed = isClosed(task.status);
  const covered = useCovered(task);
  if (task.is_event) return <EventRow task={task} space={space} showSpace={showSpace} />;
  return (
    <Swipeable
      done={task.status === "done"}
      onDone={
        task.status === "not_done" || covered
          ? undefined
          : () => patchTask(task.id, { status: task.status === "done" ? "new" : "done" })
      }
      onDelete={() => deleteWithUndo(task.id)}
      onLongPress={() => openActions(task.id)}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => openTask(task.id)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), openTask(task.id))}
        data-task-row={task.id}
        className="group relative flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-start transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-primary active:bg-slate-100"
      >
        <DoneCircle task={task} size={22} />
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "line-clamp-2 text-[15px] font-medium leading-snug",
              closed && "text-muted line-through",
              covered && "text-muted",
            )}
          >
            {task.title}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 empty:hidden">
            {showSpace && space && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: space.color }} />
                {space.name}
              </span>
            )}
            <ClaudeMark task={task} />
            {covered && <CoveredPill task={task} />}
            <HabitDots task={task} />
            {showPriority && <PriorityBadge priority={task.priority} small />}
            <TaskExtras task={task} />
          </span>
        </span>
        {clock
          ? task.due_time && (
              <span className={cn("shrink-0 text-sm font-medium tabular-nums", closed ? "text-slate-400" : "text-ink")}>
                {task.due_time}
              </span>
            )
          : !covered && <DueLabel task={task} today={today} className="shrink-0 tabular-nums" />}
        <DeleteX taskId={task.id} title={task.title} />
      </div>
    </Swipeable>
  );
}

/** With a mouse only: on touch it sat a thumb's slip away from every row, and swipe or long press delete there. */
export function DeleteX({ taskId, title }: { taskId: number; title: string }) {
  const { deleteWithUndo } = useData();
  return (
    <button
      type="button"
      data-no-swipe
      onClick={(e) => {
        e.stopPropagation();
        deleteWithUndo(taskId);
      }}
      className="-me-1.5 hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:flex"
      aria-label={`מחיקת "${title}"`}
      title="מחיקה"
    >
      <X size={17} />
    </button>
  );
}
