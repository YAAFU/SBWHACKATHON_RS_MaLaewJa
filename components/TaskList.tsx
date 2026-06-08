"use client";
import type { Task } from "@/lib/types";

export function TaskList({ tasks, onRemove }: { tasks: Task[]; onRemove: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {tasks.map((t, i) => (
        // flow-rise runs once when this row's DOM node mounts → newly added tasks
        // (and a freshly loaded example set, staggered) animate in; existing rows don't.
        <div key={t.id} className="flow-rise flex items-center justify-between rounded-xl border-[1.5px] border-[var(--flow-ink)] px-3 py-2.5" style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>
          <span className="text-sm font-medium">{t.title}</span>
          <span className="flex items-center gap-2 text-xs text-[var(--flow-muted)]">
            <span className="font-grotesk">{t.fixedTime ?? t.deadline ?? "—"}</span>
            <span className="font-grotesk">{t.durationMin}m</span>
            <button aria-label="remove" onClick={() => onRemove(t.id)} className="ml-1 text-[var(--flow-muted)]">✕</button>
          </span>
        </div>
      ))}
    </div>
  );
}
