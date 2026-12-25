"use client";

import { useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { useData } from "./DataProvider";
import { Modal, cn } from "./ui";
import { HE_DAYS, HE_DAYS_SHORT, dayOfWeek, formatShort, relativeLabel } from "@/lib/dates";
import { DAY_MAX, suggestPlan } from "@/lib/suggest";

/** "הצעה לסדר": what could move to a quieter day. Every line can be ticked off, and nothing moves before the button. */
export function SuggestPlan({ onClose }: { onClose: () => void }) {
  const { tasks, spaces, today, isTodo, patchTask, toast } = useData();
  // worked out once, when it opens: a refresh in the background must not change the list under the finger
  const [plan] = useState(() => suggestPlan(tasks.filter(isTodo), tasks.filter((t) => t.is_event), today));
  const [off, setOff] = useState<number[]>([]);
  const chosen = plan.moves.filter((m) => !off.includes(m.task.id));
  const after = plan.days.map(
    (d, i) => plan.before[i] - chosen.filter((m) => m.from === d).length + chosen.filter((m) => m.to === d).length,
  );
  const top = Math.max(...plan.before, ...after, DAY_MAX);

  function apply() {
    for (const m of chosen) void patchTask(m.task.id, { due_date: m.to });
    toast(chosen.length === 1 ? "משימה אחת עברה" : `${chosen.length} משימות עברו`, {
      action: { label: "ביטול", run: () => chosen.forEach((m) => void patchTask(m.task.id, { due_date: m.from })) },
    });
    onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="הצעה לסדר"
      footer={
        <div className="flex items-center gap-2">
          <button
            onClick={apply}
            disabled={!chosen.length}
            className="h-12 flex-1 rounded-xl bg-primary text-[15px] font-medium text-white transition-colors hover:bg-indigo-600 disabled:opacity-40"
          >
            {chosen.length === 1 ? "לאשר שינוי אחד" : `לאשר ${chosen.length} שינויים`}
          </button>
          <button onClick={onClose} className="h-12 rounded-xl px-4 text-[15px] font-medium text-slate-600 transition-colors hover:bg-slate-100">
            לא עכשיו
          </button>
        </div>
      }
    >
      <div data-suggest>
        <p className="text-sm leading-relaxed text-muted">
          עד {DAY_MAX} דברים ביום. לא זזים: מה שיש לו שעה, מה שחשוב, משימות חוזרות ומה שקשור לתאריך מסוים.
        </p>

        {/* each day: how full it is now (outline) and after the change (solid) */}
        <div className="mt-4 grid grid-cols-10 items-end gap-1 rounded-2xl border border-line bg-surface-2 px-2 pb-2 pt-3" role="img" aria-label={`עומס לפי יום, אחרי השינוי: ${plan.days.map((d, i) => `${relativeLabel(d, today)} ${after[i]}`).join(", ")}`}>
          {plan.days.map((d, i) => (
            <div key={d} className="flex flex-col items-center gap-1 text-center">
              <span className="text-xs font-medium tabular-nums">{after[i]}</span>
              <span className="relative block h-20 w-full max-w-7">
                <span
                  className="absolute inset-x-0 bottom-0 rounded-md border border-dashed border-slate-400"
                  style={{ height: `${(plan.before[i] / top) * 100}%` }}
                />
                <span
                  className={cn("absolute inset-x-0 bottom-0 rounded-md", after[i] > DAY_MAX ? "bg-amber-500" : "bg-primary")}
                  style={{ height: `${(after[i] / top) * 100}%` }}
                />
              </span>
              <span className="text-[11px] leading-tight text-muted">
                {HE_DAYS_SHORT[dayOfWeek(d)]}
                <span className="block tabular-nums">{formatShort(d)}</span>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted">הקו המקווקו: כמה יש היום. המלא: אחרי השינוי.</p>

        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {plan.moves.map((m) => {
            const on = !off.includes(m.task.id);
            const space = spaces.find((s) => s.id === m.task.space_id);
            return (
              <li key={m.task.id}>
                <button
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => setOff((o) => (on ? [...o, m.task.id] : o.filter((id) => id !== m.task.id)))}
                  className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-start transition-colors hover:bg-slate-50 active:bg-slate-100"
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2",
                      on ? "border-primary bg-primary text-white" : "border-slate-300",
                    )}
                    aria-hidden
                  >
                    {on && <Check size={15} strokeWidth={3} />}
                  </span>
                  <span className={cn("min-w-0 flex-1", !on && "opacity-50")}>
                    <span className="block text-[15px] font-medium leading-snug">{m.task.title}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: space?.color }} />
                        {space?.name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {m.from ? relativeLabel(m.from, today) : "בלי תאריך"}
                        <ArrowLeft size={12} aria-label="עוברת אל" />
                        <span className="font-medium text-ink">
                          יום {HE_DAYS[dayOfWeek(m.to)]} {formatShort(m.to)}
                        </span>
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Modal>
  );
}
