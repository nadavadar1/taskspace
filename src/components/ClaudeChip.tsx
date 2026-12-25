"use client";

import { Copy, SquareTerminal } from "lucide-react";
import { useData } from "./DataProvider";
import { claudeOpener } from "@/lib/all-tasks";
import type { Task } from "@/lib/types";

/** In a list: this one goes on in Claude Code, not here. */
export function ClaudeMark({ task }: { task: Task }) {
  if (!claudeOpener(task)) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted" title="ממשיכים ב-Claude Code">
      <SquareTerminal size={13} aria-hidden />
      Claude
    </span>
  );
}

/** On the open task: the exact words to start the Claude chat with, one tap to copy. */
export function ClaudeOpener({ task }: { task: Pick<Task, "id" | "title" | "description"> }) {
  const { toast } = useData();
  const text = claudeOpener(task);
  if (!text) return null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text!);
      toast("הועתק. פותחים צ'אט חדש ב-Claude ומדביקים");
    } catch {
      toast("ההעתקה נחסמה. אפשר ללחוץ לחיצה ארוכה על הטקסט");
    }
  }
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 py-2 pe-2 ps-3">
      <SquareTerminal size={18} className="shrink-0 text-muted" aria-hidden />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block text-xs text-muted">ממשיכים ב-Claude Code. כותבים:</span>
        <span className="block select-text break-words font-medium">{text}</span>
      </span>
      <button
        type="button"
        onClick={copy}
        className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-primary transition-colors hover:bg-primary-soft active:bg-primary-soft"
      >
        <Copy size={15} aria-hidden />
        העתקה
      </button>
    </div>
  );
}
