"use client";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Plus, CalendarDays, RefreshCw, ListTodo, CalendarRange, Map, HelpCircle } from "lucide-react";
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
import { TextTaskInput } from "@/components/TextTaskInput";

const sigOf = (ts: Task[]) =>
  ts.map((t) => `${t.id}|${t.title}|${t.place}|${t.fixedTime ?? t.deadline ?? ""}|${t.durationMin}|${t.priority}`).join(";");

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
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("input");
  const [slotOpen, setSlotOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inputMode, setInputMode] = useState<"list" | "text">("list");
  const [plannedSig, setPlannedSig] = useState<string>("");
  const [labelByDay, setLabelByDay] = useState<Record<string, string>>({});
  const [scoreByDay, setScoreByDay] = useState<Record<string, number>>({});

  // persist per-browser (no DB needed for the demo - each person's device keeps their own tasks)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const v = JSON.parse(raw);
        if (v?.tasksByDay) setTasksByDay(v.tasksByDay);
        if (v?.selectedDate) setSelectedDate(v.selectedDate);
        if (v?.labelByDay) setLabelByDay(v.labelByDay);
        if (v?.scoreByDay) setScoreByDay(v.scoreByDay);
      }
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ tasksByDay, selectedDate, labelByDay, scoreByDay })); } catch { /* ignore */ }
  }, [tasksByDay, selectedDate, labelByDay, scoreByDay]);

  const tasks = tasksByDay[selectedDate] ?? [];
  const setTasks = (next: Task[]) => setTasksByDay((m) => ({ ...m, [selectedDate]: next }));

  // load per day for the calendar heat (busy minutes / waking window)
  const monthLoad: Record<number, number> = {};
  Object.entries(tasksByDay).forEach(([date, ts]) => {
    if (!date.startsWith(`${YEAR}-06`) || !ts.length) return;
    const mins = ts.reduce((s, t) => s + t.durationMin, 0);
    monthLoad[dayNumOf(date)] = Math.min(1, mins / (16 * 60));
  });
  const monthLabels: Record<number, string> = {};
  Object.entries(labelByDay).forEach(([date, l]) => {
    if (date.startsWith(`${YEAR}-06`) && l.trim()) monthLabels[dayNumOf(date)] = l.trim();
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

  // recurring template: copy today's tasks to every still-empty weekday this month
  function repeatWeekdays() {
    const days = new Date(YEAR, MONTH + 1, 0).getDate();
    setTasksByDay((m) => {
      const next = { ...m };
      let filled = 0;
      for (let d = 1; d <= days; d++) {
        const date = dateOf(d);
        if (date === selectedDate) continue;
        const dow = new Date(YEAR, MONTH, d).getDay();
        if (dow === 0 || dow === 6) continue;
        if ((next[date] ?? []).length) continue;
        next[date] = tasks.map((t) => ({ ...t, id: crypto.randomUUID() }));
        filled++;
      }
      return filled ? next : m;
    });
  }

  function pickDay(day: number) {
    setSelectedDate(dateOf(day));
    setPlan(null);
    setEditingId(null);
    setTab("input");
  }

  async function generate() {
    setLoading(true);
    try {
      const r = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tasks }) });
      const p: PlanResult & { _fallback?: boolean } = await r.json();
      setPlan(p);
      // keep a per-day score history (B = the default low-stress plan)
      if (!p._fallback && p?.plans?.B) setScoreByDay((m) => ({ ...m, [selectedDate]: p.plans.B.controlScore }));
    } catch {
      setPlan({ ...FALLBACK_PLAN, _fallback: true } as PlanResult);
    } finally {
      setPlannedSig(sigOf(tasks));
      setTab("plan");
      setLoading(false);
    }
  }

  const needsReviewCount = tasks.filter((t) => t.needsReview).length;
  const stale = !!plan && tasks.length > 0 && plannedSig !== sigOf(tasks);

  return (
    <main className="mx-auto flex min-h-screen max-w-[420px] flex-col px-4 pb-24 pt-5">
      {loading && <PlanningOverlay taskCount={tasks.length} />}
      <header className="flex items-center justify-between">
        <div className="font-grotesk text-xl font-bold tracking-tight">flow<span className="text-[var(--flow-lime)]">_</span></div>
        <div className="flex items-center gap-3">
          <button onClick={() => startTour()} aria-label="วิธีใช้" className="flow-press flex items-center gap-1 text-[11px] font-semibold text-neutral-500">
            <HelpCircle size={15} /> วิธีใช้
          </button>
          <button onClick={() => setTab("month")} className="flow-press flex items-center gap-1 text-[11px] font-semibold text-neutral-500">
            <CalendarDays size={14} /> {DOW[new Date(YEAR, MONTH, dayNumOf(selectedDate)).getDay()]} <span className="font-grotesk">{dayNumOf(selectedDate)}</span> มิ.ย.
          </button>
        </div>
      </header>

      {tab === "input" && (
        <section className="mt-4 flex flex-1 flex-col gap-3" data-tour="input">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-2xl font-bold leading-tight">งานของ<br />{fmtHeader(selectedDate)}</h1>
            <button onClick={() => setTab("month")} className="flow-press flex shrink-0 items-center gap-1.5 rounded-xl border-[1.5px] border-[var(--flow-ink)] px-3 py-2 text-xs font-semibold">
              <CalendarDays size={15} /> เปลี่ยนวัน
            </button>
          </div>

          {/* input method: list builder vs free text → AI */}
          <Segmented value={inputMode} onChange={setInputMode}
            options={[{ value: "list", label: "ใส่ทีละงาน" }, { value: "text", label: "พิมพ์ข้อความ → AI" }]} />

          {inputMode === "text" ? (
            <TextTaskInput onParsed={(parsed) => { setTasks(parsed); setPlan(null); setEditingId(null); setInputMode("list"); }} />
          ) : (
            <>
              {needsReviewCount > 0 && (
                <div className="rounded-xl border-[1.5px] border-amber-400 bg-amber-50 p-2.5 text-xs font-medium text-amber-700">
                  มี <span className="font-grotesk">{needsReviewCount}</span> งานที่ AI ไม่ชัด - แตะแถวสีเหลืองเพื่อแก้ก่อนวางแผน
                </div>
              )}
              <TaskList tasks={tasks} editingId={editingId} onEdit={(id) => setEditingId(id)}
                onRemove={(id) => { setTasks(tasks.filter((t) => t.id !== id)); if (editingId === id) setEditingId(null); }} />
              <TaskInput onAdd={(t) => setTasks([...tasks, t])}
                editing={editingId ? tasks.find((t) => t.id === editingId) ?? null : null}
                onSave={(t) => { setTasks(tasks.map((x) => (x.id === t.id ? t : x))); setEditingId(null); }}
                onCancel={() => setEditingId(null)} />

              {tasks.length > 0 && (
                <button onClick={repeatWeekdays}
                  className="flow-press flex items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-neutral-300 py-2 text-xs font-medium text-neutral-500">
                  <RefreshCw size={12} /> ใช้ตารางนี้ซ้ำทุก จ–ศ ทั้งเดือน (เฉพาะวันที่ยังว่าง)
                </button>
              )}

              {/* small optional examples - always available, subtle */}
              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] text-neutral-400">{tasks.length ? "เริ่มใหม่ด้วยตัวอย่าง:" : "ไม่รู้จะเริ่มยังไง? ลองตัวอย่าง:"}</div>
                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLE_SETS.map((ex) => (
                    <button key={ex.id} onClick={() => { setTasks(ex.tasks.map((t) => ({ ...t, id: crypto.randomUUID() }))); setPlan(null); setEditingId(null); }}
                      className="flow-press rounded-full border border-neutral-300 px-2.5 py-1 text-xs text-neutral-500">{ex.label}</button>
                  ))}
                </div>
              </div>
            </>
          )}

          {stale && (
            <button onClick={generate} className="flow-press flex items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[var(--flow-ink)] py-2 text-xs font-semibold">
              <RefreshCw size={13} /> งานเปลี่ยนจากแผนล่าสุด - วางแผนใหม่
            </button>
          )}

          <button data-tour="generate" onClick={generate} disabled={loading || !tasks.length || needsReviewCount > 0}
            className="flow-press mt-auto flex items-center justify-center gap-2 rounded-2xl bg-[var(--flow-ink)] py-4 text-center text-base font-semibold text-white disabled:opacity-40">
            {loading ? "กำลังวางแผน..." : <>{plan ? "วางแผนใหม่" : "วางแผนวันให้ฉัน"} <ArrowRight size={18} className="text-[var(--flow-lime)]" /></>}
          </button>
        </section>
      )}

      {tab === "plan" && <PlanPanel plan={plan} stale={stale} onRegenerate={generate} />}

      {tab === "map" && (
        <section className="mt-4 flex flex-col gap-3 flow-rise" data-tour="map">
          <div className="text-[10px] uppercase tracking-widest text-neutral-400">route · {fmtHeader(selectedDate)}</div>
          {plan ? (
            <>
              <FlowMap items={plan.plans.B.schedule} coords={coordsByTask} />
              {mapsUrl(plan.plans.B.schedule) && (
                <a href={mapsUrl(plan.plans.B.schedule)!} target="_blank" rel="noopener noreferrer"
                  className="flow-press flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--flow-ink)] py-3.5 text-center text-sm font-semibold text-white">
                  นำทางใน Google Maps <ArrowUpRight size={16} className="text-[var(--flow-lime)]" />
                </a>
              )}
              <ScoreCard controlScore={plan.plans.B.controlScore} freeTimeMin={plan.plans.B.freeTimeMin} tip={plan.tip}
                schedule={plan.plans.B.schedule} riskPoints={plan.plans.B.riskPoints} />
            </>
          ) : <div className="text-sm text-neutral-400">วางแผนก่อนเพื่อดู route</div>}
        </section>
      )}

      {tab === "month" && (
        <section className="mt-4 flex flex-col gap-3 flow-rise" data-tour="month">
          <h2 className="text-xl font-bold">มิถุนายน <span className="font-grotesk">2569</span></h2>
          <div className="text-xs text-neutral-500">แตะวันเพื่อดู/ใส่งานของวันนั้น · ขีดใต้วันคือความแน่น</div>
          <MonthGrid year={YEAR} month={MONTH} load={monthLoad} selected={dayNumOf(selectedDate)} onPick={pickDay} labels={monthLabels} />
          <div className="flex flex-col gap-2 rounded-xl border-[1.5px] border-[var(--flow-ink)] p-3 text-sm">
            <div>
              <b>{fmtHeader(selectedDate)}</b>: {tasks.length ? <><span className="font-grotesk">{tasks.length}</span> งาน</> : "ยังว่าง"}
              {scoreByDay[selectedDate] != null && <> · คุมเวลาได้ <span className="font-grotesk font-semibold">{scoreByDay[selectedDate]}%</span></>}
              <button onClick={() => setTab("input")} className="ml-2 text-xs font-semibold text-neutral-500 underline">เปิดดู</button>
            </div>
            <input value={labelByDay[selectedDate] ?? ""} maxLength={20}
              onChange={(e) => setLabelByDay((m) => ({ ...m, [selectedDate]: e.target.value }))}
              placeholder="ติดป้ายวันนี้ เช่น วันประชุมหลายที่"
              className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs outline-none focus:border-[var(--flow-ink)] placeholder:text-neutral-400" />
          </div>
          <button data-tour="slot" onClick={() => setSlotOpen(true)} className="flow-press flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--flow-ink)] py-3.5 text-center text-sm font-semibold text-white">
            <Plus size={16} className="text-[var(--flow-lime)]" /> มีงานใหม่ หาวันให้
          </button>
        </section>
      )}

      <SmartSlotSheet open={slotOpen} onOpenChange={setSlotOpen} monthLoad={monthLoad} />
      <GuidedTour />
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-[420px] justify-around border-t-[1.5px] border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] pt-1.5">
        {([
          ["input", "งาน", ListTodo],
          ["plan", "แผน", CalendarRange],
          ["map", "แผนที่", Map],
          ["month", "เดือน", CalendarDays],
        ] as [Tab, string, typeof ListTodo][]).map(([k, l, Icon]) => (
          <button key={k} data-tour={`nav-${k}`} onClick={() => setTab(k)}
            className={`flow-press flex flex-1 flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] ${tab === k ? "font-semibold text-[var(--flow-ink)]" : "text-neutral-400"}`}>
            <Icon size={22} strokeWidth={tab === k ? 2.4 : 1.8} />
            {l}
          </button>
        ))}
      </nav>
    </main>
  );
}

function PlanPanel({ plan, stale, onRegenerate }: { plan: PlanResult | null; stale?: boolean; onRegenerate?: () => void }) {
  const [variant, setVariant] = useState<"A" | "B">("B");
  if (!plan) return <div className="mt-6 text-sm text-neutral-400">ยังไม่มีแผน กดวางแผนก่อน</div>;
  const isFallback = !!(plan as unknown as { _fallback?: boolean })?._fallback;
  const cur: PlanVariant = plan.plans[variant];
  return (
    <section className="mt-4 flex flex-col gap-3" data-tour="plan">
      {stale && (
        <button onClick={onRegenerate} className="flow-press flex items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-amber-400 bg-amber-50 py-2 text-xs font-semibold text-amber-700">
          <RefreshCw size={13} /> งานเปลี่ยนไปแล้ว - แผนนี้อาจไม่ตรง แตะเพื่อวางแผนใหม่
        </button>
      )}
      {isFallback && <div className="flow-fade text-[10px] text-neutral-400">โหมดสาธิต (offline)</div>}
      <div className="flow-pop flex items-center justify-between">
        <span className="rounded-full bg-[var(--flow-lime)] px-3 py-1 text-xs font-semibold">คุมได้ <span className="font-grotesk">{cur.controlScore}%</span></span>
        <span className="text-[10px] uppercase tracking-widest text-neutral-400">{variant === "B" ? "แผนเครียดน้อยสุด" : "แผนเร็วสุด"}</span>
      </div>
      <div className="flow-rise" style={{ animationDelay: "60ms" }} data-tour="ab">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-neutral-400">เลือกแผนเองได้ · แตะสลับ</div>
        <Segmented value={variant} onChange={setVariant}
          options={[
            { value: "B", label: <>เครียดน้อยสุด <span className="font-grotesk text-[10px] opacity-70">{plan.plans.B.controlScore}%</span></> },
            { value: "A", label: <>เร็วสุด <span className="font-grotesk text-[10px] opacity-70">{plan.plans.A.controlScore}%</span></> },
          ]} />
      </div>
      <Timeline items={cur.schedule} riskPoints={cur.riskPoints} />
      <div className="flow-rise" style={{ animationDelay: "240ms" }}>
        <ScoreCard controlScore={cur.controlScore} freeTimeMin={cur.freeTimeMin} tip={plan.tip}
          schedule={cur.schedule} riskPoints={cur.riskPoints}
          planLabel={variant === "B" ? "แผนเครียดน้อยสุด" : "แผนเร็วสุด"}
          altPlan={{
            label: variant === "B" ? "แผนเร็วสุด" : "แผนเครียดน้อยสุด",
            score: plan.plans[variant === "B" ? "A" : "B"].controlScore,
            onSwitch: () => setVariant((v) => (v === "B" ? "A" : "B")),
          }} />
      </div>
      <p className="flow-fade text-xs leading-relaxed text-neutral-600" style={{ animationDelay: "320ms" }}>{plan.summary}</p>
    </section>
  );
}
