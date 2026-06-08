"use client";
import { useState } from "react";
import type { Task } from "@/lib/types";
import { BKK_PLACES } from "@/lib/places";

const PRIORITIES = [["high","สำคัญมาก"],["normal","ปกติ"],["flex","ยืดได้"]] as const;

export function TaskInput({ onAdd }: { onAdd: (t: Task) => void }) {
  const [title, setTitle] = useState(""); const [place, setPlace] = useState("สยาม");
  const [time, setTime] = useState("12:00"); const [dur, setDur] = useState(60);
  const [priority, setPriority] = useState<Task["priority"]>("normal");
  function submit() {
    if (!title.trim()) return;
    onAdd({ id: crypto.randomUUID(), title: title.trim(), place, fixedTime: time, durationMin: dur, priority });
    setTitle("");
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border-[1.5px] border-dashed border-[var(--flow-ink)] p-3">
      <input value={title} onChange={(e)=>setTitle(e.target.value)} placeholder="เพิ่มงาน เช่น ประชุมทีม"
        onKeyDown={(e)=>{ if (e.key === "Enter") submit(); }}
        className="bg-transparent text-sm outline-none placeholder:text-[var(--flow-muted)]" />
      <div className="flex flex-wrap gap-2 text-xs">
        <select value={place} onChange={(e)=>setPlace(e.target.value)} className="rounded-lg border border-[var(--flow-ink)] px-2 py-1">
          {Object.keys(BKK_PLACES).map(p=> <option key={p} value={p}>{p}</option>)}
        </select>
        <input type="time" value={time} onChange={(e)=>setTime(e.target.value)} className="font-grotesk rounded-lg border border-[var(--flow-ink)] px-2 py-1" />
        <input type="number" value={dur} min={15} step={15} onChange={(e)=>setDur(+e.target.value)} className="font-grotesk w-16 rounded-lg border border-[var(--flow-ink)] px-2 py-1" />
      </div>
      <div className="flex gap-1.5">
        {PRIORITIES.map(([v,l])=>(
          <button key={v} onClick={()=>setPriority(v)}
            className={`rounded-full border-[1.5px] px-2.5 py-1 text-xs font-semibold ${priority===v?"border-[var(--flow-lime)] bg-[var(--flow-lime)]":"border-neutral-300 text-neutral-400"}`}>{l}</button>
        ))}
      </div>
      <button onClick={submit} disabled={!title.trim()}
        className="self-end rounded-full bg-[var(--flow-ink)] px-3 py-1 text-xs font-semibold text-white disabled:bg-transparent disabled:text-neutral-300">+ เพิ่ม</button>
    </div>
  );
}
