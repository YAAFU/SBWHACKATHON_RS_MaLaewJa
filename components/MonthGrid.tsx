"use client";
export type DayLoad = Record<number, number>; // day-of-month → heat 0..1
const DOW = ["อา","จ","อ","พ","พฤ","ศ","ส"];

export function MonthGrid({ year, month, load, onPick, selected, labels }:
  { year: number; month: number; load: DayLoad; onPick: (day: number) => void; selected?: number; labels?: Record<number, string> }) {
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-neutral-400">
        {DOW.map((d, i) => <div key={i}>{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => d === null ? <div key={i} /> : (
          <button key={i} onClick={() => onPick(d)}
            className={`relative aspect-square rounded-lg border text-xs font-grotesk ${selected===d?"border-[var(--flow-ink)] border-[1.5px]":"border-neutral-200"}`}>
            <span className="absolute left-1 top-1">{d}</span>
            {labels?.[d] && (
              <span className="absolute inset-x-0.5 bottom-3 truncate font-sans text-[7px] leading-none text-neutral-500">{labels[d]}</span>
            )}
            {load[d] != null && (
              <span className="absolute bottom-1.5 left-1/2 h-1.5 -translate-x-1/2 rounded-full bg-[var(--flow-ink)]"
                style={{ width: `${6 + load[d]*16}px`, opacity: 0.25 + load[d]*0.75 }} />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
