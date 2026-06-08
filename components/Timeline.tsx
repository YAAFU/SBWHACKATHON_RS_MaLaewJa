"use client";
import { AlertTriangle } from "lucide-react";
import type { ScheduleItem } from "@/lib/types";

export function Timeline({ items, riskPoints }: { items: ScheduleItem[]; riskPoints: { time: string; reason: string }[] }) {
  // remount when the schedule changes (e.g. A/B toggle) so the reveal replays
  const replayKey = items.map((it) => it.start + it.end).join("|");
  return (
    <div key={replayKey} className="flex flex-col">
      {items.map((it, i) => (
        <div key={it.taskId + i} className="flow-rise" style={{ animationDelay: `${i * 90}ms` }}>
          {it.travelFromPrevMin > 0 && (
            <div className="flex items-center gap-1.5 py-1.5 pl-1.5 text-[10.5px] text-neutral-500">
              <span className="inline-block h-3.5 w-0.5 bg-[repeating-linear-gradient(#ccc_0_3px,transparent_3px_6px)]" />
              เดินทาง ~<span className="font-grotesk">{it.travelFromPrevMin}</span> นาที · เผื่อรถติด
            </div>
          )}
          <div className="grid grid-cols-[46px_1fr] gap-2.5">
            <div className="font-grotesk pt-2.5 text-xs font-semibold">{it.start}</div>
            <div className="mb-2 rounded-xl border-[1.5px] border-[var(--flow-ink)] px-3 py-2.5">
              <div className="text-sm font-semibold">{it.title}</div>
              <div className="mt-0.5 text-[11px] text-neutral-500">{it.placeLabel} · <span className="font-grotesk">{it.start}–{it.end}</span></div>
            </div>
          </div>
        </div>
      ))}
      {riskPoints.map((r, i) => (
        <div key={i} className="grid grid-cols-[46px_1fr] gap-2.5 flow-rise" style={{ animationDelay: `${(items.length + i) * 90}ms` }}>
          <div className="font-grotesk pt-2.5 text-xs font-semibold">!</div>
          <div className="mb-2 rounded-xl border-[1.5px] border-[var(--flow-ink)] bg-[var(--flow-ink)] px-3 py-2.5 text-white">
            <div className="flex items-center gap-1.5 text-sm font-semibold"><AlertTriangle size={14} className="text-[var(--flow-lime)]" /> จุดเสี่ยงเครียด · <span className="font-grotesk">{r.time}</span></div>
            <div className="mt-0.5 text-[11px] text-[var(--flow-lime)]">{r.reason}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
