"use client";
import { useEffect, useState } from "react";

const STEPS = [
  "อ่านงานของคุณ",
  "คำนวณเวลาเดินทางในกรุงเทพ",
  "จัดลำดับตารางตามเดดไลน์",
  "หาช่วงที่เสี่ยงเครียด",
  "สร้างแผน เร็วสุด / เครียดน้อยสุด",
  "เกือบเสร็จแล้ว",
];

export function PlanningOverlay({ taskCount }: { taskCount: number }) {
  const [step, setStep] = useState(0);
  const [pct, setPct] = useState(6);

  useEffect(() => {
    // advance step text every ~3s (full call ~18s ≈ 6 steps)
    const s = setInterval(() => setStep((i) => Math.min(i + 1, STEPS.length - 1)), 3000);
    // ease the bar toward ~95% so it always feels like it's moving, then the
    // real response snaps it away when the overlay unmounts
    const p = setInterval(() => setPct((v) => (v < 95 ? v + Math.max(1, Math.round((95 - v) / 12)) : v)), 600);
    return () => { clearInterval(s); clearInterval(p); };
  }, []);

  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-[420px] flex-col items-center justify-center bg-white px-8">
      <div className="font-grotesk text-2xl font-bold tracking-tight">flow<span className="animate-pulse text-[var(--flow-lime)]">_</span></div>

      <div className="mt-8 w-full">
        <div className="flex items-end justify-between">
          <span className="text-sm font-semibold">กำลังวางแผนวันให้คุณ</span>
          <span className="font-grotesk text-sm font-bold">{pct}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-200">
          <div className="h-full rounded-full bg-[var(--flow-ink)] transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="mt-6 w-full text-left">
        {STEPS.map((label, i) => (
          <div key={i} className={`flex items-center gap-2.5 py-1.5 text-sm transition-opacity ${i <= step ? "opacity-100" : "opacity-30"}`}>
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${i < step ? "bg-[var(--flow-ink)] text-[var(--flow-lime)]" : i === step ? "border-[1.5px] border-[var(--flow-ink)]" : "border border-neutral-300"}`}>
              {i < step ? "✓" : i === step ? <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--flow-ink)]" /> : ""}
            </span>
            <span>{i === 0 ? <>อ่านงานของคุณ <span className="font-grotesk">{taskCount}</span> รายการ</> : label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
