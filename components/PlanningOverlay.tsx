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
    const s = setInterval(() => setStep((i) => Math.min(i + 1, STEPS.length - 1)), 3000);
    const p = setInterval(() => setPct((v) => (v < 95 ? v + Math.max(1, Math.round((95 - v) / 12)) : v)), 600);
    return () => { clearInterval(s); clearInterval(p); };
  }, []);

  const current = step === 0
    ? <>อ่านงานของคุณ <span className="font-grotesk">{taskCount}</span> รายการ</>
    : STEPS[step];

  return (
    <>
      {/* dim + blur the screen behind, but keep it visible */}
      <div className="fixed inset-0 z-40 mx-auto max-w-[420px] bg-white/55 backdrop-blur-[2px]" />

      {/* compact floating card pinned near the bottom */}
      <div className="fixed inset-x-0 bottom-20 z-50 mx-auto max-w-[420px] px-4">
        <div className="rounded-2xl border-[1.5px] border-[var(--flow-ink)] bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
          <div className="flex items-end justify-between">
            <span className="text-sm font-semibold">กำลังวางแผนวันให้คุณ</span>
            <span className="font-grotesk text-sm font-bold">{pct}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-200">
            <div className="h-full rounded-full bg-[var(--flow-ink)] transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>

          {/* current step + dot indicator of overall progress */}
          <div className="mt-3 flex items-center gap-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[var(--flow-ink)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--flow-ink)]" />
            </span>
            <span className="text-sm">{current}</span>
          </div>
          <div className="mt-3 flex gap-1.5">
            {STEPS.map((_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-[var(--flow-ink)]" : i === step ? "bg-[var(--flow-lime)]" : "bg-neutral-200"}`} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
