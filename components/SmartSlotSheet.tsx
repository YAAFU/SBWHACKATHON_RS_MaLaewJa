"use client";
import { useState } from "react";
import type { SlotSuggestion } from "@/lib/types";

export function SmartSlotSheet({ open, onOpenChange, monthLoad }:
  { open: boolean; onOpenChange: (o: boolean) => void; monthLoad: Record<number, number> }) {
  const [title, setTitle] = useState("ประชุมทีม");
  const [dur, setDur] = useState(120);
  const [slots, setSlots] = useState<SlotSuggestion[] | null>(null);
  const [loading, setLoading] = useState(false);

  async function find() {
    setLoading(true);
    try {
      const r = await fetch("/api/smart-slot", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newTask: { title, durationMin: dur }, monthLoad }),
      });
      const data = await r.json();
      setSlots(Array.isArray(data) ? data : []);
    } catch {
      setSlots([]);
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30" onClick={() => onOpenChange(false)} />
      <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-[420px] rounded-t-2xl border-t-[1.5px] border-[var(--flow-ink)] bg-white p-4 pb-8">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300" />
        <h3 className="text-lg font-bold">มีงานใหม่ ลงวันไหนดี?</h3>
        <div className="mt-3 flex flex-col gap-3">
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            className="rounded-lg border-[1.5px] border-[var(--flow-ink)] px-3 py-2 text-sm"
          />
          <input
            type="number"
            value={dur}
            step={30}
            onChange={e => setDur(+e.target.value)}
            className="font-grotesk w-24 rounded-lg border-[1.5px] border-[var(--flow-ink)] px-3 py-2 text-sm"
          />
          <button
            onClick={find}
            className="rounded-xl bg-[var(--flow-ink)] py-3 text-sm font-semibold text-white"
          >
            {loading ? "กำลังหา..." : "หาช่องให้ฉัน"}
          </button>
          {slots?.map((s, i) => (
            <div key={i} className="rounded-xl border-[1.5px] border-[var(--flow-ink)] p-3">
              <div className="text-sm font-semibold">
                <span className="font-grotesk">{s.date} · {s.start}–{s.end}</span>
              </div>
              <div className="mt-1 text-xs text-neutral-600">{s.reason}</div>
              <div className="mt-1 text-xs font-semibold">
                คุมได้ <span className="font-grotesk">{s.resultingControlScore}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
