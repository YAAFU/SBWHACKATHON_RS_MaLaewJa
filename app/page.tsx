"use client";
import { useEffect, useState } from "react";
import type { Task, PlanResult, PlanVariant } from "@/lib/types";
import { FALLBACK_PLAN } from "@/lib/fixtures";
import { EXAMPLE_SETS } from "@/lib/examples";
import { resolvePlace } from "@/lib/places";
import { TaskInput } from "@/components/TaskInput";
import { TaskList } from "@/components/TaskList";
import { Timeline } from "@/components/Timeline";
import { ScoreCard } from "@/components/ScoreCard";
import { FlowMap } from "@/components/FlowMap";
import { MonthGrid } from "@/components/MonthGrid";
import { SmartSlotSheet } from "@/components/SmartSlotSheet";
import { GuidedTour, startTour } from "@/components/GuidedTour";
import { PlanningOverlay } from "@/components/PlanningOverlay";
import { Segmented } from "@/components/Segmented";

type Tab = "input" | "plan" | "map" | "month";
type StopRef = { taskId: string; placeLabel: string };

// Calendar is fixed to June 2026 (Thai 2569) for the demo.
const YEAR = 2026, MONTH = 5; // 0-indexed → June
const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const dateOf = (day: number) => `${YEAR}-06-${String(day).padStart(2, "0")}`;
const dayNumOf = (date: string) => +date.slice(8, 10);
const fmtHeader = (date: string) => {
  const d = dayNumOf(date);
  return `${DOW[new Date(YEAR, MONTH, d).getDay()]} ${d} มิ.ย.`;
};
const STORE_KEY = "flow_tasks_v1";

export default function Home() {
  const [tasksByDay, setTasksByDay] = useState<Record<string, Task[]>>({});
  const [selectedDate, setSelectedDate] = useState<string>(dateOf(9));
  const [mode, setMode] = useState<"example" | "own">("example");
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("input");
  const [slotOpen, setSlotOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // persist per-browser (no DB needed for the demo — each person's device keeps their own tasks)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const v = JSON.parse(raw);
        if (v?.tasksByDay) setTasksByDay(v.tasksByDay);
        if (v?.selectedDate) setSelectedDate(v.selectedDate);
        if (v?.tasksByDay && Object.keys(v.tasksByDay).length) setMode("own");
      }
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ tasksByDay, selectedDate })); } catch { /* ignore */ }
  }, [tasksByDay, selectedDate]);

  const tasks = tasksByDay[selectedDate] ?? [];
  const setTasks = (next: Task[]) => setTasksByDay((m) => ({ ...m, [selectedDate]: next }));

  // load per day for the calendar heat (busy minutes / waking window)
  const monthLoad: Record<number, number> = {};
  Object.entries(tasksByDay).forEach(([date, ts]) => {
    if (!date.startsWith(`${YEAR}-06`) || !ts.length) return;
    const mins = ts.reduce((s, t) => s + t.durationMin, 0);
    monthLoad[dayNumOf(date)] = Math.min(1, mins / (16 * 60));
  });

  const coordsByTask: Record<string, { lat: number; lng: number }> = {};
  tasks.forEach((t) => { if (t.lat != null && t.lng != null) coordsByTask[t.id] = { lat: t.lat, lng: t.lng }; });

  function stopsOf(items: StopRef[]) {
    return items.map((it) => {
      const c = coordsByTask[it.taskId];
      if (c) return c;
      const p = resolvePlace(it.placeLabel);
      return p ? { lat: p.lat, lng: p.lng } : null;
    }).filter((x): x is { lat: number; lng: number } => x !== null);
  }
  function mapsUrl(items: StopRef[]): string | null {
    const s = stopsOf(items);
    if (s.length < 1) return null;
    const fmt = (x: { lat: number; lng: number }) => `${x.lat},${x.lng}`;
    if (s.length === 1) return `https://www.google.com/maps/search/?api=1&query=${fmt(s[0])}`;
    const origin = fmt(s[0]), dest = fmt(s[s.length - 1]);
    const way = s.slice(1, -1).map(fmt).join("|");
    let u = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=driving`;
    if (way) u += `&waypoints=${encodeURIComponent(way)}`;
    return u;
  }

  function pickDay(day: number) {
    setSelectedDate(dateOf(day));
    setPlan(null);
    setEditingId(null);
    setMode((tasksByDay[dateOf(day)]?.length ?? 0) ? "own" : "example");
    setTab("input");
  }

  async function generate() {
    setLoading(true);
    try {
      const r = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tasks }) });
      setPlan(await r.json());
    } catch {
      setPlan({ ...FALLBACK_PLAN, _fallback: true } as PlanResult);
    } finally {
      setTab("plan");
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-[420px] flex-col px-4 pb-24 pt-5">
      {loading && <PlanningOverlay taskCount={tasks.length} />}
      <header className="flex items-center justify-between">
        <div className="font-grotesk text-xl font-bold tracking-tight">flow<span className="text-[var(--flow-lime)]">_</span></div>
        <div className="flex items-center gap-3">
          <button onClick={() => startTour()} className="text-[10px] uppercase tracking-widest text-neutral-400">ทัวร์</button>
          <button onClick={() => setTab("month")} className="text-[10px] uppercase tracking-widest text-neutral-400">
            {DOW[new Date(YEAR, MONTH, dayNumOf(selectedDate)).getDay()]} <span className="font-grotesk">{dayNumOf(selectedDate)}</span> มิ.ย.
          </button>
        </div>
      </header>

      {tab === "input" && (
        <section className="mt-4 flex flex-1 flex-col gap-3" data-tour="input">
          <div className="flex items-baseline justify-between">
            <h1 className="text-2xl font-bold leading-tight">งานของ<br />{fmtHeader(selectedDate)}</h1>
            <button onClick={() => setTab("month")} className="text-xs font-semibold text-neutral-500 underline">เปลี่ยนวัน</button>
          </div>

          {/* mode switch */}
          <Segmented value={mode} onChange={setMode}
            options={[{ value: "example", label: "ลองตัวอย่าง" }, { value: "own", label: "ใส่งานเอง" }]} />

          {mode === "example" ? (
            <div className="flex flex-col gap-2">
              <div className="text-xs text-neutral-500">เลือกชุดตัวอย่าง แล้วระบบจะใส่งานลงวันนี้ให้</div>
              {EXAMPLE_SETS.map((ex) => (
                <button key={ex.id} onClick={() => { setTasks(ex.tasks.map((t) => ({ ...t, id: crypto.randomUUID() }))); setPlan(null); setMode("own"); }}
                  className="flow-press rounded-xl border-[1.5px] border-[var(--flow-ink)] p-3 text-left">
                  <div className="text-sm font-semibold">{ex.label}</div>
                  <div className="mt-0.5 text-xs text-neutral-500">{ex.hint} · <span className="font-grotesk">{ex.tasks.length}</span> งาน</div>
                </button>
              ))}
            </div>
          ) : (
            <>
              {tasks.length === 0 && <div className="rounded-xl border border-dashed border-neutral-300 p-3 text-center text-xs text-neutral-400">ยังไม่มีงานวันนี้ — เพิ่มงานจริงของคุณด้านล่าง</div>}
              <TaskList tasks={tasks} editingId={editingId} onEdit={(id) => setEditingId(id)}
                onRemove={(id) => { setTasks(tasks.filter((t) => t.id !== id)); if (editingId === id) setEditingId(null); }} />
              <TaskInput onAdd={(t) => setTasks([...tasks, t])}
                editing={editingId ? tasks.find((t) => t.id === editingId) ?? null : null}
                onSave={(t) => { setTasks(tasks.map((x) => (x.id === t.id ? t : x))); setEditingId(null); }}
                onCancel={() => setEditingId(null)} />
            </>
          )}

          <button data-tour="generate" onClick={generate} disabled={loading || !tasks.length}
            className="flow-press mt-auto rounded-2xl bg-[var(--flow-ink)] py-4 text-center text-base font-semibold text-white disabled:opacity-40">
            {loading ? "กำลังวางแผน..." : <>วางแผนวันให้ฉัน <span className="font-grotesk text-[var(--flow-lime)]">→</span></>}
          </button>
        </section>
      )}

      {tab === "plan" && <PlanPanel plan={plan} />}

      {tab === "map" && (
        <section className="mt-4 flex flex-col gap-3 flow-rise" data-tour="map">
          <div className="text-[10px] uppercase tracking-widest text-neutral-400">route · {fmtHeader(selectedDate)}</div>
          {plan ? (
            <>
              <FlowMap items={plan.plans.B.schedule} coords={coordsByTask} />
              {mapsUrl(plan.plans.B.schedule) && (
                <a href={mapsUrl(plan.plans.B.schedule)!} target="_blank" rel="noopener noreferrer"
                  className="flow-press rounded-2xl bg-[var(--flow-ink)] py-3.5 text-center text-sm font-semibold text-white">
                  นำทางใน Google Maps <span className="font-grotesk text-[var(--flow-lime)]">↗</span>
                </a>
              )}
              <ScoreCard controlScore={plan.plans.B.controlScore} freeTimeMin={plan.plans.B.freeTimeMin} tip={plan.tip} />
            </>
          ) : <div className="text-sm text-neutral-400">วางแผนก่อนเพื่อดู route</div>}
        </section>
      )}

      {tab === "month" && (
        <section className="mt-4 flex flex-col gap-3 flow-rise" data-tour="month">
          <h2 className="text-xl font-bold">มิถุนายน <span className="font-grotesk">2569</span></h2>
          <div className="text-xs text-neutral-500">แตะวันเพื่อดู/ใส่งานของวันนั้น · ขีดใต้วันคือความแน่น</div>
          <MonthGrid year={YEAR} month={MONTH} load={monthLoad} selected={dayNumOf(selectedDate)} onPick={pickDay} />
          <div className="rounded-xl border-[1.5px] border-[var(--flow-ink)] p-3 text-sm">
            <b>{fmtHeader(selectedDate)}</b>: {tasks.length ? <><span className="font-grotesk">{tasks.length}</span> งาน</> : "ยังว่าง"}
            <button onClick={() => setTab("input")} className="ml-2 text-xs font-semibold text-neutral-500 underline">เปิดดู</button>
          </div>
          <button data-tour="slot" onClick={() => setSlotOpen(true)} className="flow-press rounded-2xl bg-[var(--flow-ink)] py-3.5 text-center text-sm font-semibold text-white">
            + มีงานใหม่ หาวันให้ <span className="font-grotesk text-[var(--flow-lime)]">→</span>
          </button>
        </section>
      )}

      <SmartSlotSheet open={slotOpen} onOpenChange={setSlotOpen} monthLoad={monthLoad} />
      <GuidedTour />
      <nav className="fixed inset-x-0 bottom-0 mx-auto flex max-w-[420px] justify-around border-t border-neutral-200 bg-white py-3 text-xs">
        {([["input", "งาน"], ["plan", "แผน"], ["map", "แผนที่"], ["month", "เดือน"]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} data-tour={`nav-${k}`} onClick={() => setTab(k)} className={tab === k ? "font-semibold" : "text-neutral-400"}>{l}</button>
        ))}
      </nav>
    </main>
  );
}

function PlanPanel({ plan }: { plan: PlanResult | null }) {
  const [variant, setVariant] = useState<"A" | "B">("B");
  if (!plan) return <div className="mt-6 text-sm text-neutral-400">ยังไม่มีแผน กดวางแผนก่อน</div>;
  const isFallback = !!(plan as unknown as { _fallback?: boolean })?._fallback;
  const cur: PlanVariant = plan.plans[variant];
  return (
    <section className="mt-4 flex flex-col gap-3" data-tour="plan">
      {isFallback && <div className="flow-fade text-[10px] text-neutral-400">โหมดสาธิต (offline)</div>}
      <div className="flow-pop flex items-center justify-between">
        <span className="rounded-full bg-[var(--flow-lime)] px-3 py-1 text-xs font-semibold">คุมได้ <span className="font-grotesk">{cur.controlScore}%</span></span>
        <span className="text-[10px] uppercase tracking-widest text-neutral-400">{variant === "B" ? "แผนเครียดน้อยสุด" : "แผนเร็วสุด"}</span>
      </div>
      <div className="flow-rise" style={{ animationDelay: "60ms" }} data-tour="ab">
        <Segmented value={variant} onChange={setVariant}
          options={[
            { value: "B", label: <>เครียดน้อยสุด <span className="font-grotesk text-[10px] opacity-70">{plan.plans.B.controlScore}%</span></> },
            { value: "A", label: <>เร็วสุด <span className="font-grotesk text-[10px] opacity-70">{plan.plans.A.controlScore}%</span></> },
          ]} />
      </div>
      <Timeline items={cur.schedule} riskPoints={cur.riskPoints} />
      <div className="flow-rise" style={{ animationDelay: "240ms" }}>
        <ScoreCard controlScore={cur.controlScore} freeTimeMin={cur.freeTimeMin} tip={plan.tip} />
      </div>
      <p className="flow-fade text-xs leading-relaxed text-neutral-600" style={{ animationDelay: "320ms" }}>{plan.summary}</p>
    </section>
  );
}
