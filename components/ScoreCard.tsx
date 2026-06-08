"use client";
import { useEffect, useState } from "react";
import type { PlanResult } from "@/lib/types";

export function ScoreCard({ plan }: { plan: PlanResult }) {
  const hrs = (plan.freeTimeMin / 60).toFixed(1);
  // grow the bar from 0 → controlScore on mount / when score changes
  const [barW, setBarW] = useState(0);
  useEffect(() => {
    setBarW(0);
    const t = setTimeout(() => setBarW(plan.controlScore), 80);
    return () => clearTimeout(t);
  }, [plan.controlScore]);
  return (
    <div className="rounded-2xl border-[1.5px] border-[var(--flow-ink)] p-3.5">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-neutral-400">คะแนนคุมเวลา</div>
          <div className="font-grotesk text-4xl font-bold leading-none">
            {plan.controlScore}<span className="text-base">%</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-widest text-neutral-400">เวลาว่าง</div>
          <div className="text-2xl font-bold leading-none"><span className="font-grotesk">{hrs}</span> ชม</div>
        </div>
      </div>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-neutral-200">
        <div className="flow-bar h-full rounded-full bg-[var(--flow-ink)]" style={{ width: `${barW}%` }} />
      </div>
      <div className="mt-2 text-xs text-neutral-600">💡 {plan.tip}</div>
    </div>
  );
}
