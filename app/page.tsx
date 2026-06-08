"use client";
import { useState } from "react";
import type { Task, PlanResult } from "@/lib/types";
import { DEMO_TASKS, FALLBACK_PLAN } from "@/lib/fixtures";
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

type Tab = "input" | "plan" | "map" | "month";

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>(DEMO_TASKS);
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("input");
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [slotOpen, setSlotOpen] = useState(false);
  const monthLoad = { 9: 0.8, 10: 0.3, 11: 0.6, 12: 0.2, 16: 0.9, 18: 0.5 } as Record<number, number>;

  // real coordinates per task (from preset chips or place search)
  const coordsByTask: Record<string, { lat: number; lng: number }> = {};
  tasks.forEach((t) => { if (t.lat != null && t.lng != null) coordsByTask[t.id] = { lat: t.lat, lng: t.lng }; });

  function stopsOf(items: { taskId: string; placeLabel: string }[]) {
    return items.map((it) => {
      const c = coordsByTask[it.taskId];
      if (c) return c;
      const p = resolvePlace(it.placeLabel);
      return p ? { lat: p.lat, lng: p.lng } : null;
    }).filter((x): x is { lat: number; lng: number } => x !== null);
  }

  // open real turn-by-turn navigation in Google Maps for the ordered route
  function mapsUrl(items: { taskId: string; placeLabel: string }[]): string | null {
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

  async function generate() {
    setLoading(true);
    try {
      const r = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tasks }) });
      setPlan(await r.json());
    } catch {
      // network failure: keep the demo alive with the offline fallback plan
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
          <button onClick={()=>startTour()} className="text-[10px] uppercase tracking-widest text-neutral-400">ทัวร์</button>
          <div className="text-[10px] uppercase tracking-widest text-neutral-400">จ. <span className="font-grotesk">8</span> มิ.ย.</div>
        </div>
      </header>

      {tab === "input" && (
        <section className="mt-4 flex flex-1 flex-col gap-3" data-tour="input">
          <h1 className="text-2xl font-bold leading-tight">มีอะไรต้องทำ<br/>วันนี้บ้าง?</h1>
          <div>
            <div className="mb-1.5 text-[10px] uppercase tracking-widest text-neutral-400">ลองตัวอย่าง</div>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_SETS.map((ex)=>(
                <button key={ex.id} onClick={()=>{ setTasks(ex.tasks); setPlan(null); }}
                  className="flow-press rounded-full border-[1.5px] border-[var(--flow-ink)] px-3 py-1 text-xs font-semibold">{ex.label}</button>
              ))}
            </div>
          </div>
          <TaskList tasks={tasks} onRemove={(id)=>setTasks(tasks.filter(t=>t.id!==id))} />
          <TaskInput onAdd={(t)=>setTasks([...tasks, t])} />
          <button data-tour="generate" onClick={generate} disabled={loading || !tasks.length}
            className="flow-press mt-auto rounded-2xl bg-[var(--flow-ink)] py-4 text-center text-base font-semibold text-white disabled:opacity-40">
            {loading ? "กำลังวางแผน..." : <>วางแผนวันให้ฉัน <span className="font-grotesk text-[var(--flow-lime)]">→</span></>}
          </button>
        </section>
      )}

      {tab === "plan" && <PlanPanel plan={plan} />}
      {tab === "map" && (
        <section className="mt-4 flex flex-col gap-3 flow-rise" data-tour="map">
          <div className="text-[10px] uppercase tracking-widest text-neutral-400">route วันนี้</div>
          {plan ? (
            <>
              <FlowMap items={plan.plans.B} coords={coordsByTask} />
              {mapsUrl(plan.plans.B) && (
                <a href={mapsUrl(plan.plans.B)!} target="_blank" rel="noopener noreferrer"
                  className="flow-press rounded-2xl bg-[var(--flow-ink)] py-3.5 text-center text-sm font-semibold text-white">
                  นำทางใน Google Maps <span className="font-grotesk text-[var(--flow-lime)]">↗</span>
                </a>
              )}
              <ScoreCard plan={plan} />
            </>
          ) : <div className="text-sm text-neutral-400">วางแผนก่อนเพื่อดู route</div>}
        </section>
      )}
      {tab === "month" && (
        <section className="mt-4 flex flex-col gap-3 flow-rise" data-tour="month">
          <h2 className="text-xl font-bold">มิถุนายน <span className="font-grotesk">2569</span></h2>
          <MonthGrid year={2026} month={5} load={monthLoad} selected={pickedDay ?? undefined}
            onPick={(d)=>setPickedDay(d)} />
          {pickedDay && <div className="rounded-xl border-[1.5px] border-[var(--flow-ink)] p-3 text-sm">วันที่ <span className="font-grotesk">{pickedDay}</span>: {monthLoad[pickedDay] ? "มีงานอยู่" : "ว่าง"}</div>}
          <button data-tour="slot" onClick={()=>setSlotOpen(true)} className="flow-press rounded-2xl bg-[var(--flow-ink)] py-3.5 text-center text-sm font-semibold text-white">
            + มีงานใหม่ <span className="font-grotesk text-[var(--flow-lime)]">→</span>
          </button>
        </section>
      )}

      <SmartSlotSheet open={slotOpen} onOpenChange={setSlotOpen} monthLoad={monthLoad} />
      <GuidedTour />
      <nav className="fixed inset-x-0 bottom-0 mx-auto flex max-w-[420px] justify-around border-t border-neutral-200 bg-white py-3 text-xs">
        {([["input","งาน"],["plan","แผน"],["map","แผนที่"],["month","เดือน"]] as [Tab,string][]).map(([k,l])=>(
          <button key={k} data-tour={`nav-${k}`} onClick={()=>setTab(k)} className={tab===k?"font-semibold":"text-neutral-400"}>{l}</button>
        ))}
      </nav>
    </main>
  );
}

function PlanPanel({ plan }: { plan: PlanResult | null }) {
  const [variant, setVariant] = useState<"A" | "B">("B");
  if (!plan) return <div className="mt-6 text-sm text-neutral-400">ยังไม่มีแผน กดวางแผนก่อน</div>;
  const isFallback = !!(plan as unknown as { _fallback?: boolean })?._fallback;
  return (
    <section className="mt-4 flex flex-col gap-3" data-tour="plan">
      {isFallback && <div className="flow-fade text-[10px] text-neutral-400">โหมดสาธิต (offline)</div>}
      <div className="flow-pop flex items-center justify-between">
        <span className="rounded-full bg-[var(--flow-lime)] px-3 py-1 text-xs font-semibold">คุมได้ <span className="font-grotesk">{plan.controlScore}%</span></span>
      </div>
      <div className="flow-rise flex rounded-full border-[1.5px] border-[var(--flow-ink)] p-1 text-xs font-semibold" style={{ animationDelay: "60ms" }} data-tour="ab">
        {(["B", "A"] as const).map(v => (
          <button key={v} onClick={() => setVariant(v)} className={`flex-1 rounded-full py-1.5 transition-colors ${variant === v ? "bg-[var(--flow-ink)] text-[var(--flow-lime)]" : ""}`}>
            {v === "B" ? "เครียดน้อยสุด" : "เร็วสุด"}
          </button>
        ))}
      </div>
      <Timeline items={plan.plans[variant]} riskPoints={plan.riskPoints} />
      <div className="flow-rise" style={{ animationDelay: "240ms" }}><ScoreCard plan={plan} /></div>
      <p className="flow-fade text-xs leading-relaxed text-neutral-600" style={{ animationDelay: "320ms" }}>{plan.summary}</p>
    </section>
  );
}
