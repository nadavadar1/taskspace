"use client";

import { useState } from "react";
import { ArrowLeft, CalendarPlus, Check, X } from "lucide-react";
import { useData } from "./DataProvider";
import { Modal, cn } from "./ui";
import { lightestDay } from "@/lib/all-tasks";
import { PRIORITY_MAP } from "@/lib/constants";
import { relativeLabel } from "@/lib/dates";
import type { Task } from "@/lib/types";

/** Undated tasks, one at a time with four answers. Nothing is deleted, and stopping halfway loses nothing. */
export function WeeklyReview({ onClose }: { onClose: () => void }) {
  const { tasks, spaces, today, isTodo, patchTask, toast } = useData();
  // the order is fixed when it opens, so answering one never reshuffles the rest
  const [ids] = useState(() =>
    tasks
      .filter((t) => isTodo(t) && t.status !== "on_hold" && !t.due_date)
      .sort((a, b) => PRIORITY_MAP[a.priority].rank - PRIORITY_MAP[b.priority].rank || a.id - b.id)
      .map((t) => t.id),
  );
  const [i, setI] = useState(0);
  const task = tasks.find((t) => t.id === ids[i]);
  const space = spaces.find((s) => s.id === task?.space_id);
  const day = lightestDay(tasks.filter(isTodo), today);

  function answer(t: Task, patch: Partial<Pick<Task, "due_date" | "status" | "status_note">>, message: string) {
    const was = { due_date: t.due_date, status: t.status, status_note: t.status_note };
    void patchTask(t.id, patch);
    setI(i + 1);
    toast(message, {
      action: {
        label: "ביטול",
        run: () => {
          void patchTask(t.id, was);
          setI(i);
        },
      },
    });
  }

  const btn = "flex min-h-13 items-center justify-center gap-2 rounded-xl px-3 text-[15px] font-medium transition-[background-color,transform] active:scale-[0.98]";
  return (
    <Modal open onClose={onClose} title="בלי תאריך, אחת אחת">
      {task ? (
        <div data-review>
          <p className="mb-3 text-sm tabular-nums text-muted">
            {i + 1} מתוך {ids.length}
          </p>
          <div className="min-h-40 rounded-2xl border border-line bg-surface-2 p-4">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs text-muted">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: space?.color }} aria-hidden />
              {space?.name}
            </p>
            <p className="text-lg font-semibold leading-snug">{task.title}</p>
            {task.description && (
              <p className="scroll-thin mt-2 max-h-40 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-muted">{task.description}</p>
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              onClick={() => answer(task, { due_date: day }, `נקבעה: ${relativeLabel(day, today)}`)}
              className={cn(btn, "bg-primary text-white hover:bg-indigo-600")}
            >
              <CalendarPlus size={17} aria-hidden />
              השבוע
            </button>
            <button onClick={() => setI(i + 1)} className={cn(btn, "border border-line hover:bg-slate-50")}>
              <ArrowLeft size={17} aria-hidden />
              לא עכשיו
            </button>
            <button onClick={() => answer(task, { status: "done" }, "סומנה כבוצעה")} className={cn(btn, "border border-line hover:bg-slate-50")}>
              <Check size={17} aria-hidden />
              כבר עשיתי
            </button>
            <button
              onClick={() => answer(task, { status: "not_done", status_note: "לא רלוונטי" }, "ירדה מהרשימה. לא נמחקה")}
              className={cn(btn, "border border-line hover:bg-slate-50")}
            >
              <X size={17} aria-hidden />
              לא רלוונטי
            </button>
          </div>
          <p className="mt-3 text-xs text-muted">״השבוע״ קובע את היום הכי פנוי: {relativeLabel(day, today)}. ״לא עכשיו״ משאיר אותה כמו שהיא.</p>
        </div>
      ) : (
        <div className="py-8 text-center">
          <p className="text-lg font-semibold">עברת על כולן</p>
          <button onClick={onClose} className="mt-4 h-11 rounded-xl bg-primary px-6 text-sm font-medium text-white">
            סיום
          </button>
        </div>
      )}
    </Modal>
  );
}
