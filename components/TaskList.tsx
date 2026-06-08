"use client";
import { Pencil, X } from "lucide-react";
import type { Task } from "@/lib/types";

export function TaskList({ tasks, onRemove, onEdit, editingId }:
  { tasks: Task[]; onRemove: (id: string) => void; onEdit?: (id: string) => void; editingId?: string | null }) {
  return (
    <div className="flex flex-col gap-2">
      {tasks.map((t, i) => (
        // flow-rise runs once when this row's DOM node mounts → newly added tasks
        // (and a freshly loaded example set, staggered) animate in; existing rows don't.
        <div key={t.id} className={`flow-rise flex items-center justify-between rounded-xl border-[1.5px] px-3 py-2.5 ${editingId === t.id ? "border-[var(--flow-lime)] bg-[#fbffe9]" : "border-[var(--flow-ink)]"}`} style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>
          <button onClick={() => onEdit?.(t.id)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
            <span className="truncate text-sm font-medium">{t.title}</span>
            <span className="shrink-0 text-[10px] text-neutral-400">{t.place}</span>
          </button>
          <span className="flex shrink-0 items-center gap-2 text-xs text-[var(--flow-muted)]">
            <span className="font-grotesk">{t.fixedTime ?? t.deadline ?? "—"}</span>
            <span className="font-grotesk">{t.durationMin}m</span>
            <button aria-label="edit" onClick={() => onEdit?.(t.id)} className="text-[var(--flow-muted)] hover:text-[var(--flow-ink)]"><Pencil size={14} /></button>
            <button aria-label="remove" onClick={() => onRemove(t.id)} className="text-[var(--flow-muted)] hover:text-[var(--flow-ink)]"><X size={15} /></button>
          </span>
        </div>
      ))}
    </div>
  );
}
