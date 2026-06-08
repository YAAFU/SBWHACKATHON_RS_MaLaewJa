"use client";
import type { ReactNode } from "react";

// Segmented control with a sliding indicator that animates to the active option.
export function Segmented<T extends string>({ options, value, onChange }:
  { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void }) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const n = options.length;
  return (
    <div className="relative flex rounded-full border-[1.5px] border-[var(--flow-ink)] p-1 text-xs font-semibold">
      {/* sliding pill */}
      <div
        className="pointer-events-none absolute bottom-1 top-1 rounded-full bg-[var(--flow-ink)] transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${n})`, transform: `translateX(${idx * 100}%)` }}
      />
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)}
          className={`relative z-10 flex-1 rounded-full py-1.5 transition-colors duration-200 ${o.value === value ? "text-[var(--flow-lime)]" : "text-[var(--flow-ink)]"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
