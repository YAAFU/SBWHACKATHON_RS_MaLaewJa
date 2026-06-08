"use client";
import { useEffect, useRef, useState } from "react";
import type { Task } from "@/lib/types";
import { BKK_PLACES } from "@/lib/places";
import { LocationPicker } from "@/components/LocationPicker";

const PRIORITIES = [["high", "สำคัญมาก"], ["normal", "ปกติ"], ["flex", "ยืดได้"]] as const;
type Picked = { name: string; lat?: number; lng?: number };
type Hit = { name: string; lat: number; lng: number };

export function TaskInput({ onAdd }: { onAdd: (t: Task) => void }) {
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState<Picked>({ ...BKK_PLACES["สยาม"] });
  const [time, setTime] = useState("12:00");
  const [dur, setDur] = useState(60);
  const [priority, setPriority] = useState<Task["priority"]>("normal");

  // real place search (Nominatim via /api/geocode)
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [searching, setSearching] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (query.trim().length < 2) { setHits([]); return; }
    setSearching(true);
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/geocode?q=${encodeURIComponent(query.trim())}`);
        setHits(await r.json());
      } catch { setHits([]); } finally { setSearching(false); }
    }, 350);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [query]);

  function submit() {
    if (!title.trim()) return;
    onAdd({
      id: crypto.randomUUID(), title: title.trim(),
      place: place.name, lat: place.lat, lng: place.lng,
      fixedTime: time, durationMin: dur, priority,
    });
    setTitle(""); setQuery(""); setHits([]);
  }

  const hasRealPin = place.lat != null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border-[1.5px] border-dashed border-[var(--flow-ink)] p-3">
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เพิ่มงาน เช่น ประชุมทีม"
        onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        className="bg-transparent text-sm outline-none placeholder:text-[var(--flow-muted)]" />

      {/* chosen place */}
      <div className="flex items-center gap-1.5 text-xs">
        <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${hasRealPin ? "bg-[var(--flow-ink)] text-[var(--flow-lime)]" : "border border-neutral-300 text-neutral-400"}`}>📍</span>
        <span className="font-semibold">{place.name}</span>
        {hasRealPin && <span className="font-grotesk text-[10px] text-neutral-400">{place.lat!.toFixed(3)}, {place.lng!.toFixed(3)}</span>}
      </div>

      {/* preset quick chips */}
      <div className="flex flex-wrap gap-1.5">
        {Object.keys(BKK_PLACES).map((k) => (
          <button key={k} onClick={() => setPlace({ ...BKK_PLACES[k] })}
            className={`rounded-full border px-2.5 py-1 text-xs ${place.name === k ? "border-[var(--flow-ink)] bg-[var(--flow-ink)] text-white" : "border-neutral-300 text-neutral-500"}`}>{k}</button>
        ))}
      </div>

      {/* pin on map */}
      <button onClick={() => setPickerOpen(true)}
        className="flow-press self-start rounded-full border-[1.5px] border-[var(--flow-ink)] px-3 py-1 text-xs font-semibold">📍 ปักหมุดบนแผนที่</button>
      <LocationPicker open={pickerOpen} onClose={() => setPickerOpen(false)}
        initial={place.lat != null && place.lng != null ? { lat: place.lat, lng: place.lng } : undefined}
        onPick={(l) => { setPlace({ name: l.name, lat: l.lat, lng: l.lng }); setPickerOpen(false); }} />

      {/* real place search */}
      <div className="relative">
        <input value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="🔎 ค้นหาสถานที่จริง (เช่น เซ็นทรัลเวิลด์, ม.ธรรมศาสตร์)"
          className="w-full rounded-lg border border-[var(--flow-ink)] px-2.5 py-1.5 text-xs outline-none placeholder:text-neutral-400" />
        {(searching || hits.length > 0) && query.trim().length >= 2 && (
          <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border-[1.5px] border-[var(--flow-ink)] bg-white shadow-lg">
            {searching && <div className="px-3 py-2 text-xs text-neutral-400">กำลังค้นหา...</div>}
            {!searching && hits.length === 0 && <div className="px-3 py-2 text-xs text-neutral-400">ไม่พบสถานที่</div>}
            {hits.map((h, i) => (
              <button key={i} onClick={() => { setPlace({ name: h.name, lat: h.lat, lng: h.lng }); setQuery(""); setHits([]); }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-neutral-100">
                <span>📍</span><span className="line-clamp-1">{h.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="font-grotesk rounded-lg border border-[var(--flow-ink)] px-2 py-1" />
        <input type="number" value={dur} min={15} step={15} onChange={(e) => setDur(+e.target.value)} className="font-grotesk w-16 rounded-lg border border-[var(--flow-ink)] px-2 py-1" />
      </div>

      <div className="flex gap-1.5">
        {PRIORITIES.map(([v, l]) => (
          <button key={v} onClick={() => setPriority(v)}
            className={`rounded-full border-[1.5px] px-2.5 py-1 text-xs font-semibold ${priority === v ? "border-[var(--flow-lime)] bg-[var(--flow-lime)]" : "border-neutral-300 text-neutral-400"}`}>{l}</button>
        ))}
      </div>

      <button onClick={submit} disabled={!title.trim()}
        className="flow-press self-end rounded-full bg-[var(--flow-ink)] px-3 py-1 text-xs font-semibold text-white disabled:bg-transparent disabled:text-neutral-300">+ เพิ่ม</button>
    </div>
  );
}
