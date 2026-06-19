"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Plus, RefreshCw, ChevronLeft, ChevronRight, HelpCircle, Sparkles, Trash2, SlidersHorizontal, Map as MapIcon, Check, MessageCircle, Send, Loader2, Pencil } from "lucide-react";
import type { Task, PlanResult, PlanVariant, AutoMode } from "@/lib/types";
import { FALLBACK_PLAN } from "@/lib/fixtures";
import { EXAMPLE_SETS } from "@/lib/examples";
import { DEMO_PLANS } from "@/lib/demoPlans";
import { resolvePlace, estimateTravelMin } from "@/lib/places";
import { TaskInput } from "@/components/TaskInput";
import { TaskList } from "@/components/TaskList";
import { Timeline } from "@/components/Timeline";
import { ScoreCard } from "@/components/ScoreCard";
import { FlowMap } from "@/components/FlowMap";
import { MonthGrid, type DayStatus } from "@/components/MonthGrid";
import { SmartSlotSheet } from "@/components/SmartSlotSheet";
import { GuidedTour, startTour } from "@/components/GuidedTour";
import { PlanningOverlay } from "@/components/PlanningOverlay";
import { Segmented } from "@/components/Segmented";
import { TextTaskInput } from "@/components/TextTaskInput";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Modal } from "@/components/ui/modal";

const sigOf = (ts: Task[]) =>
  ts.map((t) => `${t.id}|${t.title}|${t.place}|${t.fixedTime ?? t.deadline ?? ""}|${t.durationMin}|${t.priority}`).join(";");
const tagSig = (ts: Task[]) => ts.map((t) => `${t.id}${t.title}${t.priority}`).join("|");
// id-independent signature → detect an unmodified demo example set
const exSig = (ts: Task[]) => ts.map((t) => `${t.title}|${t.place}|${t.fixedTime ?? ""}|${t.durationMin ?? ""}|${t.priority}`).join(";");
const matchExample = (ts: Task[]) => { const s = exSig(ts); return EXAMPLE_SETS.find((e) => exSig(e.tasks) === s)?.id ?? null; };

type View = "agenda" | "day" | "plan" | "map" | "month";

const pad = (n: number) => String(n).padStart(2, "0");
const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const TH_MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const TH_MON_FULL = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const dateOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parts = (date: string) => ({ y: +date.slice(0, 4), m: +date.slice(5, 7) - 1, d: +date.slice(8, 10) });
const fmtHeader = (date: string) => { const { y, m, d } = parts(date); return `${DOW[new Date(y, m, d).getDay()]} ${d} ${TH_MON[m]}`; };
const fmtDur = (min: number) => { const h = Math.floor(min / 60), m = min % 60; return [h ? `${h}ชม` : "", m ? `${m}น` : ""].filter(Boolean).join(" ") || "0น"; };
const toMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const fmtMin = (t: number) => `${pad(Math.floor((t % 1440) / 60))}:${pad(t % 60)}`;
const PRIO_RANK: Record<Task["priority"], number> = { high: 0, normal: 1, flex: 2 };
const endOf = (start: string, durMin: number) => fmtMin(toMin(start) + (Number.isFinite(durMin) ? durMin : 0));
const hashDate = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 100; };
// deterministic mock activities for past demo days (so reviewing a green/red day shows real-looking tasks)
const MOCK_POOL: Omit<Task, "id" | "done">[] = [
  { title: "ทำงานออฟฟิศ", place: "สยาม", fixedTime: "10:00", durationMin: 180, priority: "high" },
  { title: "ประชุมทีม", place: "อโศก", fixedTime: "13:30", durationMin: 60, priority: "normal" },
  { title: "ออกกำลังกาย", place: "ลาดพร้าว", fixedTime: "18:00", durationMin: 60, priority: "flex" },
  { title: "กินข้าวกับเพื่อน", place: "ทองหล่อ", fixedTime: "19:30", durationMin: 90, priority: "normal" },
  { title: "อ่านหนังสือ", place: "บ้าน", fixedTime: "21:00", durationMin: 60, priority: "flex" },
];
function mockTasksFor(date: string): Task[] {
  const h = hashDate(date);
  if (h < 15) return []; // blank day
  const done = h < 82;   // matches the calendar coloring (else "miss")
  const count = 3 + (h % 3); // 3-5 tasks
  return MOCK_POOL.slice(0, count).map((a, i) => ({ ...a, id: `mock-${date}-${i}`, done: done ? true : i < count - 1 }));
}
const STORE_KEY = "flow_tasks_v1";

const AUTO_LABEL: Record<AutoMode, string> = {
  manual: "เช็คเอง",
  time: "เช็คเอง · เสร็จออโต้เมื่อถึงเวลา",
  location: "เช็คเอง · เสร็จออโต้เมื่อถึงสถานที่ (จำลอง)",
  both: "เสร็จออโต้เมื่อถึงเวลา และถึงสถานที่",
};

type Sched = { taskId: string; title: string; placeLabel: string; start: string; end: string; travelFromPrevMin: number };
// derive a schedule straight from the tasks (sorted by time) — map/steps work without waiting for AI
function tasksToSchedule(ts: Task[]): Sched[] {
  const sorted = [...ts].sort((a, b) => toMin(a.fixedTime ?? a.deadline ?? "23:59") - toMin(b.fixedTime ?? b.deadline ?? "23:59"));
  return sorted.map((t, i) => {
    const start = t.fixedTime ?? t.deadline ?? "12:00";
    let travel = 0;
    if (i > 0) { const p = resolvePlace(sorted[i - 1].place), c = resolvePlace(t.place); if (p && c) travel = estimateTravelMin(p, c); }
    return { taskId: t.id, title: t.title, placeLabel: t.place, start, end: endOf(start, t.durationMin || 30), travelFromPrevMin: travel };
  });
}

export default function Home() {
  const [tasksByDay, setTasksByDay] = useState<Record<string, Task[]>>({});
  const [selectedDate, setSelectedDate] = useState<string>(dateOf(2026, 5, 9));
  const [today, setToday] = useState<string>("");
  const [ym, setYm] = useState({ y: 2026, m: 5 });
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [planByDay, setPlanByDay] = useState<Record<string, PlanResult>>({}); // remember each day's arranged flow
  const [planSigByDay, setPlanSigByDay] = useState<Record<string, string>>({});
  const [planLite, setPlanLite] = useState<PlanResult | null>(null);
  const [importantOnly, setImportantOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [liteLoading, setLiteLoading] = useState(false);
  const [view, setView] = useState<View>("agenda");
  const [slotOpen, setSlotOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"form" | "ai">("form");
  const [kbInset, setKbInset] = useState(0); // on-screen keyboard height (iOS), keeps bottom sheets above the keyboard
  const [mapFocus, setMapFocus] = useState(-1); // route step-through index shared between map + step list (-1 = overview)
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickDayMode, setPickDayMode] = useState(false);
  const [pickClosing, setPickClosing] = useState(false);
  const [pickEnter, setPickEnter] = useState(false); // drives backdrop opacity transition (in + out)
  const [deletingDate, setDeletingDate] = useState<string | null>(null);
  const [slideDir, setSlideDir] = useState(1); // month nav slide direction
  const [revealDate, setRevealDate] = useState<string | null>(null); // swipe-to-delete reveal
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const touchX = useRef<number | null>(null);
  const planAbort = useRef<AbortController | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [plannedSig, setPlannedSig] = useState<string>("");
  const [labelByDay, setLabelByDay] = useState<Record<string, string>>({});
  const [scoreByDay, setScoreByDay] = useState<Record<string, number>>({});
  const [autoTagByDay, setAutoTagByDay] = useState<Record<string, { tag: string; sig: string }>>({});
  const [autoDefault, setAutoDefault] = useState<AutoMode>("manual"); // global default check mode
  const [autoByDay, setAutoByDay] = useState<Record<string, AutoMode>>({}); // per-day override
  const [chosenVarByDay, setChosenVarByDay] = useState<Record<string, "A" | "B">>({}); // applied flow variant
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMsgs, setChatMsgs] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [mockByDay, setMockByDay] = useState<Record<string, Task[]>>({}); // demo-only past activities (not persisted, not listed)
  const [tagLoading, setTagLoading] = useState<Record<string, boolean>>({});
  const [tagEditDate, setTagEditDate] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState("");

  // real "today" (set after mount → avoids SSR hydration mismatch)
  useEffect(() => { const d = new Date(); setToday(dateOf(d.getFullYear(), d.getMonth(), d.getDate())); }, []);
  // scroll the calendar (top) into view when entering pick-a-day mode
  useEffect(() => { if (pickDayMode) window.scrollTo({ top: 0, behavior: "smooth" }); }, [pickDayMode]);
  useEffect(() => { setMapFocus(-1); }, [view]); // reset route step-through when leaving/entering the map

  // track on-screen keyboard height via visualViewport (iOS Safari ignores interactiveWidget),
  // so bottom sheets can lift above the keyboard instead of being covered by it.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onChange = () => setKbInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    vv.addEventListener("resize", onChange);
    vv.addEventListener("scroll", onChange);
    onChange();
    return () => { vv.removeEventListener("resize", onChange); vv.removeEventListener("scroll", onChange); };
  }, []);
  // backdrop fade: enter on next frame, exit when pickDayMode clears
  useEffect(() => {
    if (pickDayMode) { const r = requestAnimationFrame(() => setPickEnter(true)); return () => cancelAnimationFrame(r); }
    setPickEnter(false);
  }, [pickDayMode]);

  // persist per-browser (no DB for the demo)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const v = JSON.parse(raw);
        if (v?.tasksByDay) setTasksByDay(v.tasksByDay);
        if (v?.selectedDate) { setSelectedDate(v.selectedDate); const p = parts(v.selectedDate); setYm({ y: p.y, m: p.m }); }
        if (v?.labelByDay) setLabelByDay(v.labelByDay);
        if (v?.scoreByDay) setScoreByDay(v.scoreByDay);
        if (v?.autoTagByDay) setAutoTagByDay(v.autoTagByDay);
        if (v?.autoDefault) setAutoDefault(v.autoDefault);
        if (v?.autoByDay) setAutoByDay(v.autoByDay);
      }
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ tasksByDay, selectedDate, labelByDay, scoreByDay, autoTagByDay, autoDefault, autoByDay })); } catch { /* ignore */ }
  }, [tasksByDay, selectedDate, labelByDay, scoreByDay, autoTagByDay, autoDefault, autoByDay]);

  const tasks = tasksByDay[selectedDate] ?? mockByDay[selectedDate] ?? [];
  const setTasks = (next: Task[]) => setTasksByDay((m) => ({ ...m, [selectedDate]: next }));

  const autoMode: AutoMode = autoByDay[selectedDate] ?? autoDefault;
  function toggleDone(id: string) { setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t))); }
  function checkin(id: string) { setTasks(tasks.map((t) => (t.id === id ? { ...t, done: true } : t))); }

  // the day list/map always reflect the tasks (applying a plan writes AI times back into them)
  const chosenVar = chosenVarByDay[selectedDate];
  const planForDay = planByDay[selectedDate];
  const activeSchedule: Sched[] = tasksToSchedule(tasks);
  const taskById: Record<string, Task> = Object.fromEntries(tasks.map((t) => [t.id, t]));
  const inSched = new Set(activeSchedule.map((s) => s.taskId));
  const orderedTasks: Task[] = [...activeSchedule.map((s) => taskById[s.taskId]).filter(Boolean), ...tasks.filter((t) => !inSched.has(t.id))];
  const schedInfo: Record<string, { start: string; end: string; travel: number }> =
    Object.fromEntries(activeSchedule.map((s) => [s.taskId, { start: s.start, end: s.end, travel: s.travelFromPrevMin }]));

  // auto-check by clock: on the real today, mark a task done once its end time passes
  useEffect(() => {
    if (selectedDate !== today) return;
    if (!(autoMode === "time" || autoMode === "both")) return;
    const tick = () => {
      const n = new Date(); const nowMin = n.getHours() * 60 + n.getMinutes();
      setTasksByDay((m) => {
        const ts = m[selectedDate]; if (!ts) return m;
        let changed = false;
        const next = ts.map((t) => {
          if (t.done || t.durationMin == null || !t.fixedTime) return t;
          const end = toMin(t.fixedTime) + t.durationMin;
          if (nowMin >= end) { changed = true; return { ...t, done: true }; }
          return t;
        });
        return changed ? { ...m, [selectedDate]: next } : m;
      });
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [selectedDate, today, autoMode]); // eslint-disable-line react-hooks/exhaustive-deps

  function loadOf(y: number, m: number): Record<number, number> {
    const pre = `${y}-${pad(m + 1)}`, out: Record<number, number> = {};
    Object.entries(tasksByDay).forEach(([date, ts]) => {
      if (!date.startsWith(pre) || !ts.length) return;
      out[+date.slice(8, 10)] = Math.min(1, ts.reduce((s, t) => s + (t.durationMin ?? 30), 0) / (16 * 60));
    });
    return out;
  }
  function labelsOf(y: number, m: number): Record<number, string> {
    const pre = `${y}-${pad(m + 1)}`, out: Record<number, string> = {};
    Object.entries(labelByDay).forEach(([date, l]) => { if (date.startsWith(pre) && l.trim()) out[+date.slice(8, 10)] = l.trim(); });
    return out;
  }
  // per-day flow status for calendar coloring: done (all checked), miss (past day, not all done), pending (has tasks ahead)
  function statusOf(y: number, m: number): Record<number, DayStatus> {
    const pre = `${y}-${pad(m + 1)}`, out: Record<number, DayStatus> = {};
    Object.entries(tasksByDay).forEach(([date, ts]) => {
      if (!date.startsWith(pre) || !ts.length) return;
      const day = +date.slice(8, 10);
      if (ts.every((t) => t.done)) out[day] = "done";
      else if (today && date < today) out[day] = "miss";
      else out[day] = "pending";
    });
    // prototype demo: auto-fill ENTIRE PAST MONTHS (not the current month) with a deterministic mock history
    if (today) {
      const tp = parts(today);
      const isPastMonth = y < tp.y || (y === tp.y && m < tp.m);
      if (isPastMonth) {
        const days = new Date(y, m + 1, 0).getDate();
        for (let d = 1; d <= days; d++) {
          if (out[d]) continue;
          const h = hashDate(dateOf(y, m, d));
          if (h < 15) continue;              // ~15% left blank (free day)
          out[d] = h < 82 ? "done" : "miss"; // mostly done, a few missed
        }
      }
    }
    return out;
  }
  const monthLoad = loadOf(ym.y, ym.m);
  const monthStatus = statusOf(ym.y, ym.m);


  // agenda: today first, then upcoming days that have tasks
  const base = today || selectedDate;
  const agendaDates = (() => {
    const set = new Set<string>([base, selectedDate]); // today + whatever day is picked (incl past)
    Object.keys(tasksByDay).forEach((d) => { if ((tasksByDay[d]?.length ?? 0) > 0) set.add(d); }); // every day with tasks (past for review + future)
    return [...set].sort();
  })();
  // calendar pick on the home page → select + scroll to that day's card (don't enter the flow)
  function agendaPick(day: number) { const date = dateOf(ym.y, ym.m, day); ensureMock(date); setSelectedDate(date); setScrollTarget(date); }
  useEffect(() => {
    if (!scrollTarget) return;
    cardRefs.current[scrollTarget]?.scrollIntoView({ behavior: "smooth", block: "center" });
    setScrollTarget(null);
  }, [scrollTarget]);
  function dayTag(date: string): string {
    const manual = labelByDay[date]?.trim();
    if (manual) return manual;
    return autoTagByDay[date]?.tag || "";
  }

  // lazily ask AI for a day tag (Haiku) when a day on the agenda lacks one
  const inflight = useRef<Set<string>>(new Set());
  useEffect(() => {
    const dates = view === "agenda" ? agendaDates : view === "day" ? [selectedDate] : [];
    dates.forEach((date) => {
      const ts = tasksByDay[date] ?? mockByDay[date] ?? [];
      if (!ts.length || labelByDay[date]?.trim()) return;
      const sig = tagSig(ts);
      if (autoTagByDay[date]?.sig === sig || inflight.current.has(date)) return;
      inflight.current.add(date);
      setTagLoading((m) => ({ ...m, [date]: true }));
      fetch("/api/day-tag", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tasks: ts }) })
        .then((r) => r.json())
        .then((d) => { if (d?.tag) setAutoTagByDay((m) => ({ ...m, [date]: { tag: d.tag, sig } })); })
        .catch(() => { /* ignore */ })
        .finally(() => { inflight.current.delete(date); setTagLoading((m) => { const n = { ...m }; delete n[date]; return n; }); });
    });
  }, [view, tasksByDay, mockByDay, labelByDay, selectedDate]); // eslint-disable-line react-hooks/exhaustive-deps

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

  function repeatWeekdays() {
    const { y, m } = parts(selectedDate);
    const days = new Date(y, m + 1, 0).getDate();
    setTasksByDay((map) => {
      const next = { ...map };
      let filled = 0;
      for (let d = 1; d <= days; d++) {
        const date = dateOf(y, m, d);
        if (date === selectedDate) continue;
        const dow = new Date(y, m, d).getDay();
        if (dow === 0 || dow === 6) continue;
        if ((next[date] ?? []).length) continue;
        next[date] = tasks.map((t) => ({ ...t, id: crypto.randomUUID() }));
        filled++;
      }
      return filled ? next : map;
    });
  }

  // demo: materialize mock activities when opening a colored PAST-MONTH day (so you can review what was missed)
  function ensureMock(date: string) {
    if ((tasksByDay[date]?.length ?? 0) > 0 || mockByDay[date] || !today) return;
    const tp = parts(today), dp = parts(date);
    const pastMonth = dp.y < tp.y || (dp.y === tp.y && dp.m < tp.m);
    if (!pastMonth) return;
    const mk = mockTasksFor(date);
    if (mk.length) setMockByDay((m) => ({ ...m, [date]: mk }));
  }
  function applyDayPlan(date: string) {
    setPlan(planByDay[date] ?? null);
    setPlannedSig(planSigByDay[date] ?? "");
    setPlanLite(null); setImportantOnly(false);
  }
  function openDay(date: string) {
    ensureMock(date);
    setSelectedDate(date);
    const p = parts(date); setYm({ y: p.y, m: p.m });
    applyDayPlan(date);
    setEditingId(null);
    setView("day");
  }
  function pickDay(day: number) { openDay(dateOf(ym.y, ym.m, day)); }
  function selectDay(date: string) { setSelectedDate(date); applyDayPlan(date); }
  function shiftMonth(delta: number) {
    setSlideDir(delta >= 0 ? 1 : -1);
    setYm(({ y, m }) => { const nm = m + delta; return { y: y + Math.floor(nm / 12), m: ((nm % 12) + 12) % 12 }; });
  }
  function deleteDay(date: string) {
    setTasksByDay((m) => { const n = { ...m }; delete n[date]; return n; });
    setLabelByDay((m) => { const n = { ...m }; delete n[date]; return n; });
    setAutoTagByDay((m) => { const n = { ...m }; delete n[date]; return n; });
    setScoreByDay((m) => { const n = { ...m }; delete n[date]; return n; });
    setPlanByDay((m) => { const n = { ...m }; delete n[date]; return n; });
    setPlanSigByDay((m) => { const n = { ...m }; delete n[date]; return n; });
    if (selectedDate === date) { setPlan(null); setPlanLite(null); }
    setRevealDate(null);
  }
  function animateDelete(date: string) { setDeletingDate(date); setTimeout(() => { deleteDay(date); setDeletingDate(null); }, 300); }
  function closePick() { setPickDayMode(false); setPickClosing(true); setTimeout(() => setPickClosing(false), 300); }
  function openAddTo(date: string) { setSelectedDate(date); setEditingId(null); setSheetMode("form"); setSheetOpen(true); }
  function openTagEdit(date: string) { setTagEditDate(date); setTagDraft(labelByDay[date] ?? autoTagByDay[date]?.tag ?? ""); }
  function saveTag() {
    if (!tagEditDate) return;
    const v = tagDraft.trim();
    setLabelByDay((m) => { const n = { ...m }; if (v) n[tagEditDate] = v; else delete n[tagEditDate]; return n; });
    setTagEditDate(null);
  }
  function openEdit(id: string) { setEditingId(id); setSheetMode("form"); setSheetOpen(true); }

  async function planFor(ts: Task[]): Promise<PlanResult> {
    try {
      const r = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tasks: ts }) });
      return await r.json();
    } catch {
      return { ...FALLBACK_PLAN, _fallback: true } as PlanResult;
    }
  }
  function cancelGenerate() { planAbort.current?.abort(); planAbort.current = null; setLoading(false); }
  function commitPlan(p: PlanResult & { _fallback?: boolean }) {
    setPlan(p);
    setPlanByDay((m) => ({ ...m, [selectedDate]: p }));
    setPlanSigByDay((m) => ({ ...m, [selectedDate]: sigOf(tasks) }));
    if (!p._fallback && p?.plans?.B) setScoreByDay((m) => ({ ...m, [selectedDate]: p.plans.B.controlScore }));
    setPlannedSig(sigOf(tasks));
    setView("plan");
  }
  async function generate() {
    const controller = new AbortController();
    planAbort.current = controller;
    setLoading(true);
    setPlanLite(null); setImportantOnly(false);

    // demo: unmodified example sets use the pre-baked AI plan (fake ~3s progress, still cancellable)
    const exId = matchExample(tasks);
    if (exId && DEMO_PLANS[exId]) {
      await new Promise((res) => setTimeout(res, 3000));
      if (controller.signal.aborted) return;
      commitPlan(DEMO_PLANS[exId] as PlanResult);
      setLoading(false); planAbort.current = null;
      return;
    }

    let p: (PlanResult & { _fallback?: boolean }) | null = null;
    try {
      const r = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tasks }), signal: controller.signal });
      p = await r.json();
    } catch {
      if (controller.signal.aborted) { return; } // user cancelled → leave the day view as-is
      p = { ...FALLBACK_PLAN, _fallback: true } as PlanResult & { _fallback?: boolean };
    } finally {
      if (!controller.signal.aborted) { setLoading(false); planAbort.current = null; }
    }
    if (controller.signal.aborted || !p) return;
    commitPlan(p);
  }
  // apply a chosen variant: write the AI schedule (times, durations, inserted tasks) back into the day's tasks
  function applyFlow(v: "A" | "B") {
    const p = planByDay[selectedDate]; if (!p) return;
    const sched = p.plans[v].schedule;
    const byId: Record<string, Task> = Object.fromEntries(tasks.map((t) => [t.id, t]));
    const next: Task[] = sched.map((s) => {
      const dur = Math.max(15, toMin(s.end) - toMin(s.start));
      const ex = s.taskId ? byId[s.taskId] : undefined;
      if (ex) return { ...ex, fixedTime: s.start, durationMin: dur };
      return { id: crypto.randomUUID(), title: s.title, place: s.placeLabel, fixedTime: s.start, durationMin: dur, priority: "normal", aiAdded: true };
    });
    const inSched = new Set(sched.map((s) => s.taskId).filter(Boolean));
    const leftover = tasks.filter((t) => !inSched.has(t.id));
    const merged = [...next, ...leftover];
    setTasks(merged);
    setChosenVarByDay((m) => ({ ...m, [selectedDate]: v }));
    setPlannedSig(sigOf(merged)); // matches the tasks now → not stale
    setView("day");
  }
  async function sendChat() {
    const text = chatInput.trim();
    if (!text || chatLoading) return;
    const nextMsgs = [...chatMsgs, { role: "user" as const, content: text }];
    setChatMsgs(nextMsgs); setChatInput(""); setChatLoading(true);
    try {
      const r = await fetch("/api/refine", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tasks, messages: nextMsgs }) });
      const d = await r.json();
      setChatMsgs((m) => [...m, { role: "assistant", content: d.reply ?? "..." }]);
      if (d.hasUpdate && Array.isArray(d.tasks) && d.tasks.length) {
        const doneTitles = new Set(tasks.filter((t) => t.done).map((t) => t.title));
        const newTasks: Task[] = d.tasks.map((v: { title: string; place: string; fixedTime: string; durationMin: number; lockTime: boolean; priority: Task["priority"]; aiAdded: boolean }) => ({
          id: crypto.randomUUID(), title: v.title, place: v.place || "",
          fixedTime: v.fixedTime || undefined, durationMin: v.durationMin > 0 ? v.durationMin : undefined,
          lockTime: v.lockTime || undefined, priority: v.priority, aiAdded: v.aiAdded || undefined,
          done: doneTitles.has(v.title) || undefined,
        }));
        setTasks(newTasks);
        setPlan(null);
        setChosenVarByDay((m) => { const n = { ...m }; delete n[selectedDate]; return n; });
      }
    } catch {
      setChatMsgs((m) => [...m, { role: "assistant", content: "ลองใหม่อีกครั้งนะ" }]);
    } finally { setChatLoading(false); }
  }
  async function toggleImportant(on: boolean) {
    setImportantOnly(on);
    if (on && !planLite) {
      setLiteLoading(true);
      setPlanLite(await planFor(tasks.filter((t) => t.priority !== "flex")));
      setLiteLoading(false);
    }
  }

  const flexCount = tasks.filter((t) => t.priority === "flex").length;
  const curPlan = importantOnly ? planLite : plan;
  const needsReviewCount = tasks.filter((t) => t.needsReview).length;
  const stale = !!plan && tasks.length > 0 && plannedSig !== sigOf(tasks);

  // day strip (day view)
  const sel = parts(selectedDate);
  const daysInMonth = new Date(sel.y, sel.m + 1, 0).getDate();
  const stripStart = Math.min(Math.max(1, sel.d - 3), Math.max(1, daysInMonth - 6));
  const strip = Array.from({ length: Math.min(7, daysInMonth) }, (_, i) => stripStart + i).filter((d) => d <= daysInMonth);
  const stripLoad = loadOf(sel.y, sel.m);

  return (
    <main className={`relative mx-auto flex min-h-screen max-w-[420px] flex-col px-4 pt-5 ${view === "day" ? "pb-28" : "pb-10"}`}>
      <PlanningOverlay open={loading} taskCount={tasks.length} onCancel={cancelGenerate} />
      <header className="flex items-center justify-between">
        <div className="font-grotesk text-[26px] font-bold leading-none tracking-tight">flow<span className="text-[var(--flow-lime)]">_</span></div>
        <div className="flex items-center gap-3">
          <button data-tour="month-btn" onClick={() => startTour()} aria-label="วิธีใช้" className="flow-press flex items-center gap-1 text-[11px] font-semibold text-neutral-500">
            <HelpCircle size={15} /> วิธีใช้
          </button>
        </div>
      </header>

      {/* ── AGENDA (home) = one card per day ── */}
      {view === "agenda" && (
        <section className="mt-4 flex flex-1 flex-col gap-3" data-tour="input">
          {/* mini month calendar at top — also the pick-a-day surface (expands in place) */}
          {(pickDayMode || pickClosing) && <div className={`fixed inset-0 z-40 mx-auto max-w-[420px] bg-white/60 backdrop-blur-md transition-opacity duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${pickEnter ? "opacity-100" : "opacity-0"}`} onClick={closePick} />}
          <div className={`relative rounded-2xl border-[1.5px] p-3 transition-all duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${(pickDayMode || pickClosing) ? "z-50" : ""} ${pickDayMode ? "border-[var(--flow-ink)] bg-white shadow-[0_16px_50px_rgba(0,0,0,.18)]" : "border-neutral-200"}`}>
            <div className={`grid transition-all duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${pickDayMode ? "mb-3 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <div className="overflow-hidden text-center">
                <div className="text-xl font-bold leading-snug">เลือกวันเพื่อสร้าง <span className="font-grotesk">flow<span className="text-[var(--flow-lime)]">_</span></span> ใหม่</div>
              </div>
            </div>
            <div className="mb-1.5 flex items-center justify-between">
              <button onClick={() => shiftMonth(-1)} className="flow-press rounded-full p-1 text-neutral-400"><ChevronLeft size={16} /></button>
              <button onClick={() => setPickerOpen(true)} className="flow-press flex items-center gap-1 text-sm font-bold">{TH_MON_FULL[ym.m]} <span className="font-grotesk">{ym.y + 543}</span>{!pickDayMode && <ChevronRight size={14} className="rotate-90 text-neutral-400" />}</button>
              <button onClick={() => shiftMonth(1)} className="flow-press rounded-full p-1 text-neutral-400"><ChevronRight size={16} /></button>
            </div>
            <div key={`${ym.y}-${ym.m}`} className={`overflow-hidden ${slideDir >= 0 ? "flow-slide-next" : "flow-slide-prev"}`}>
              <MonthGrid compact pickMode={pickDayMode} year={ym.y} month={ym.m} load={monthLoad} labels={labelsOf(ym.y, ym.m)} status={pickDayMode ? undefined : monthStatus}
                onPick={pickDayMode ? (day) => { const d = dateOf(ym.y, ym.m, day); setSelectedDate(d); closePick(); setTimeout(() => openDay(d), 300); } : agendaPick}
                minDate={pickDayMode ? (today || undefined) : undefined}
                selected={sel.m === ym.m && sel.y === ym.y ? sel.d : undefined}
                today={today && parts(today).m === ym.m && parts(today).y === ym.y ? parts(today).d : undefined} />
            </div>
            {!pickDayMode && (
              <div className="mt-2 flex items-center justify-center gap-3 text-[10px] text-neutral-400">
                <span className="flex items-center gap-1"><span className="flex h-3.5 w-3.5 items-center justify-center rounded-[4px] bg-[#e7f8ec] text-[8px] font-bold text-emerald-700">✓</span> เสร็จ</span>
                <span className="flex items-center gap-1"><span className="flex h-3.5 w-3.5 items-center justify-center rounded-[4px] bg-[#eaf4fe] text-[8px] font-bold text-sky-600">•</span> มีงานรอ</span>
                <span className="flex items-center gap-1"><span className="flex h-3.5 w-3.5 items-center justify-center rounded-[4px] bg-[#fdecec] text-[8px] font-bold text-red-500">✕</span> ไม่สำเร็จ</span>
              </div>
            )}
            <div className={`grid transition-all duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${pickDayMode ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <div className="overflow-hidden">
                <button onClick={closePick} className="flow-press mx-auto mt-3 block rounded-full border-[1.5px] border-[var(--flow-ink)] px-5 py-2 text-sm font-semibold">ยกเลิก</button>
              </div>
            </div>
          </div>

          <h1 className="font-grotesk text-3xl font-bold leading-none tracking-tight">Your flow<span className="text-[var(--flow-lime)]">_</span>(s)</h1>
          <div className="flex flex-col gap-2.5">
            {agendaDates.map((date) => {
              const ts = (tasksByDay[date] ?? mockByDay[date] ?? []).slice().sort((a, b) =>
                PRIO_RANK[a.priority] - PRIO_RANK[b.priority] || toMin(a.fixedTime ?? a.deadline ?? "23:59") - toMin(b.fixedTime ?? b.deadline ?? "23:59"));
              const isToday = date === today;
              const p = parts(date);
              const dow = DOW[new Date(p.y, p.m, p.d).getDay()];
              const tag = dayTag(date);
              const show = ts.slice(0, 3);
              const picked = date === selectedDate;
              const revealed = revealDate === date;
              const isPast = !!today && date < today;
              const allDone = ts.length > 0 && ts.every((t) => t.done);
              return (
                <div key={date} className="flow-rise scroll-mt-4">
                <div className={`relative overflow-hidden rounded-2xl bg-red-500 transition-all duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${deletingDate === date ? "scale-90 opacity-0" : ""}`}>
                  {/* red delete panel behind (revealed on swipe-left / trash tap) */}
                  <button onClick={() => animateDelete(date)} aria-label="ลบทั้งวัน"
                    className="absolute inset-y-0 right-0 flex w-24 flex-col items-center justify-center gap-1 bg-red-500 text-xs font-semibold text-white">
                    <Trash2 size={18} /> ลบทั้งวัน
                  </button>
                  <div role="button" tabIndex={0} ref={(el) => { cardRefs.current[date] = el; }}
                    onClick={() => { if (tagEditDate === date) return; revealed ? setRevealDate(null) : openDay(date); }}
                    onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
                    onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (touchX.current ?? 0); if (dx < -40) setRevealDate(date); else if (dx > 40) setRevealDate(null); }}
                    style={{ transform: revealed ? "translateX(-6rem)" : "translateX(0)" }}
                    className={`relative flex w-full cursor-pointer gap-3.5 rounded-2xl border-[1.5px] bg-white p-3.5 text-left transition-transform duration-200 ease-[cubic-bezier(.22,1,.36,1)] ${picked ? "border-[var(--flow-ink)] ring-2 ring-[var(--flow-lime)]" : isToday ? "border-[var(--flow-ink)]" : "border-neutral-200"}`}>
                  {/* date column (hero) */}
                  <div className="flex w-[58px] shrink-0 flex-col">
                    <span className={`text-[11px] font-semibold uppercase tracking-wide ${isToday ? "text-[var(--flow-ink)]" : "text-neutral-400"}`}>{isToday ? "วันนี้" : dow}</span>
                    <span className="font-grotesk text-[40px] font-bold leading-[0.95] tracking-tight">{p.d}</span>
                    <span className="text-sm font-bold leading-none">{TH_MON[p.m]}</span>
                  </div>
                  {/* content */}
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      {tagEditDate === date ? (
                        <input autoFocus value={tagDraft} maxLength={24} placeholder="ตั้งชื่อวัน" onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setTagDraft(e.target.value)} onBlur={saveTag}
                          onKeyDown={(e) => { if (e.key === "Enter") saveTag(); if (e.key === "Escape") setTagEditDate(null); }}
                          className="min-w-0 flex-1 rounded-md border-[1.5px] border-[var(--flow-ink)] px-2 py-0.5 text-base font-bold outline-none placeholder:font-normal placeholder:text-neutral-300" />
                      ) : (
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="min-w-0 truncate text-base font-bold leading-snug">{tag || (ts.length ? "ยังไม่ได้ตั้งชื่อวัน" : "ยังว่าง")}</span>
                          {ts.length > 0 && <span role="button" aria-label="แก้ชื่อวัน" onClick={(e) => { e.stopPropagation(); openTagEdit(date); }} className="shrink-0 text-neutral-300 hover:text-[var(--flow-ink)]"><Pencil size={12} /></span>}
                        </div>
                      )}
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isPast && ts.length > 0 && (allDone
                          ? <span className="rounded-full bg-[#e7f8ec] px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">✓ เสร็จ</span>
                          : <span className="rounded-full bg-[#fdecec] px-1.5 py-0.5 text-[10px] font-semibold text-red-500">✕ ไม่สำเร็จ</span>)}
                        <span className="font-grotesk rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600">{ts.length} งาน</span>
                        {ts.length > 0 && (
                          <span role="button" aria-label="ลบทั้งวัน" onClick={(e) => { e.stopPropagation(); setRevealDate(revealed ? null : date); }}
                            className="flow-press flex h-6 w-6 items-center justify-center rounded-full text-neutral-300 hover:text-red-500">
                            <Trash2 size={14} />
                          </span>
                        )}
                      </div>
                    </div>
                    {show.length > 0 ? (
                      <div className="flex flex-col gap-0.5">
                        {show.map((t) => (
                          <div key={t.id} className="flex items-center gap-2 text-xs text-neutral-600">
                            <span className="font-grotesk w-9 shrink-0 font-semibold text-[var(--flow-ink)]">{t.fixedTime ?? t.deadline ?? "-"}</span>
                            <span className="truncate">{t.title}</span>
                            {t.priority === "high" && <span className="shrink-0 rounded-full bg-[var(--flow-lime)] px-1.5 text-[9px] font-semibold">สำคัญ</span>}
                          </div>
                        ))}
                        <div className="mt-0.5 flex items-center justify-between text-[11px] font-semibold text-neutral-400">
                          <span>{ts.length > 3 ? <>+ อีก <span className="font-grotesk">{ts.length - 3}</span> งาน</> : ""}</span>
                          <span className="flex items-center gap-0.5">เปิดดู <ChevronRight size={13} /></span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-xs text-neutral-400">
                        ยังไม่มีงาน แตะเพิ่ม <ChevronRight size={13} />
                      </div>
                    )}
                  </div>
                  </div>
                </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── DAY ── */}
      {view === "day" && (
        <section className="mt-4 flex flex-1 flex-col gap-3" data-tour="day">
          <BackBar title="วันอื่น ๆ" onBack={() => setView("agenda")} />
          {/* day strip */}
          <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
            {strip.map((d) => {
              const date = dateOf(sel.y, sel.m, d);
              const active = date === selectedDate;
              return (
                <button key={d} onClick={() => selectDay(date)}
                  className={`flow-press flex min-w-[44px] flex-1 flex-col items-center gap-0.5 rounded-xl border-[1.5px] py-1.5 ${active ? "border-[var(--flow-ink)] bg-[var(--flow-ink)] text-white" : "border-neutral-200 text-neutral-500"}`}>
                  <span className="text-[10px]">{DOW[new Date(sel.y, sel.m, d).getDay()]}</span>
                  <span className="font-grotesk text-sm font-semibold">{d}</span>
                  <span className={`h-1 w-1 rounded-full ${stripLoad[d] ? (active ? "bg-[var(--flow-lime)]" : "bg-[var(--flow-ink)]") : "bg-transparent"}`} />
                </button>
              );
            })}
          </div>

          <div className="flex items-end justify-between">
            <h1 className="text-2xl font-bold leading-tight"><span className="font-grotesk">flow<span className="text-[var(--flow-lime)]">_</span></span> ของ<br />{fmtHeader(selectedDate)}</h1>
            <div className="flex items-center gap-2 pb-1">
              <span className="font-grotesk text-sm text-neutral-400">{tasks.length} งาน</span>
              <button onClick={() => setSettingsOpen(true)} aria-label="ตั้งค่าการเช็ค" className="flow-press text-neutral-400 hover:text-[var(--flow-ink)]"><SlidersHorizontal size={17} /></button>
            </div>
          </div>

          {/* editable day title (AI-suggested, user can override) */}
          {tasks.length > 0 && (
            <div className="-mt-1">
              {tagLoading[selectedDate] ? (
                <span className="flex items-center gap-1.5 text-lg font-bold text-neutral-400"><Loader2 size={16} className="animate-spin" /> AI กำลังตั้งชื่อวัน...</span>
              ) : tagEditDate === selectedDate ? (
                <input autoFocus value={tagDraft} maxLength={24} placeholder="ตั้งชื่อวันนี้"
                  onChange={(e) => setTagDraft(e.target.value)} onBlur={saveTag}
                  onKeyDown={(e) => { if (e.key === "Enter") saveTag(); if (e.key === "Escape") setTagEditDate(null); }}
                  className="w-full rounded-lg border-[1.5px] border-[var(--flow-ink)] px-3 py-1.5 text-lg font-bold outline-none placeholder:font-normal placeholder:text-neutral-300" />
              ) : (
                <button onClick={() => openTagEdit(selectedDate)} className="flow-press flex items-center gap-2 text-left text-lg font-bold text-[var(--flow-ink)]">
                  {(labelByDay[selectedDate]?.trim() || autoTagByDay[selectedDate]?.tag) ? (
                    <>
                      <span>{labelByDay[selectedDate]?.trim() || autoTagByDay[selectedDate]?.tag}</span>
                      {!labelByDay[selectedDate]?.trim() && autoTagByDay[selectedDate]?.tag && <span className="rounded-full bg-[#eaf4fe] px-1.5 py-0.5 text-[9px] font-semibold text-sky-600">by AI</span>}
                      <Pencil size={14} className="text-neutral-400" />
                    </>
                  ) : <span className="text-base font-semibold text-neutral-400">+ ตั้งชื่อวัน</span>}
                </button>
              )}
            </div>
          )}

          {chosenVar && planForDay && (
            <div className="flex items-center justify-between rounded-xl bg-neutral-100 px-3 py-2 text-xs">
              <span className="font-medium">ใช้แผน <b>{chosenVar === "B" ? "เครียดน้อยสุด" : "เร็วสุด"}</b> · คุมเวลาได้ <span className="font-grotesk font-semibold">{planForDay.plans[chosenVar].controlScore}%</span></span>
              <button onClick={() => setView("plan")} className="font-semibold text-neutral-500 underline">เปลี่ยน/จัดใหม่</button>
            </div>
          )}

          {needsReviewCount > 0 && (
            <div className="rounded-xl border-[1.5px] border-amber-400 bg-amber-50 p-2.5 text-xs font-medium text-amber-700">
              มี <span className="font-grotesk">{needsReviewCount}</span> งานที่ AI ไม่ชัด แตะการ์ดสีเหลืองเพื่อแก้ก่อนวางแผน
            </div>
          )}

          {tasks.length > 0 ? (
            <>
              <TaskList tasks={orderedTasks} editingId={editingId} onEdit={openEdit} autoMode={autoMode} schedule={schedInfo}
                onToggleDone={toggleDone} onCheckin={checkin}
                onRemove={(id) => { setTasks(tasks.filter((t) => t.id !== id)); if (editingId === id) setEditingId(null); }} />
              <div className="flex gap-2">
                <button onClick={() => setView("map")} className="flow-press flex flex-1 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[var(--flow-ink)] py-2.5 text-sm font-semibold">
                  <MapIcon size={15} /> แผนที่ทีละ step
                </button>
                <button onClick={() => setChatOpen(true)} className="flow-press flex flex-1 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[var(--flow-ink)] py-2.5 text-sm font-semibold">
                  <MessageCircle size={15} /> คุยกับ AI ปรับ flow
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-dashed border-neutral-300 p-5 text-center">
              <div className="text-sm font-medium text-neutral-500">ยังไม่มีงานวันนี้</div>
              <div className="text-xs text-neutral-400">กดปุ่ม + มุมขวาล่างเพื่อเพิ่มงานแรก หรือลองตัวอย่าง:</div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {EXAMPLE_SETS.map((ex) => (
                  <button key={ex.id} onClick={() => { setTasks(ex.tasks.map((t) => ({ ...t, id: crypto.randomUUID() }))); setPlan(null); }}
                    className="flow-press rounded-full border border-neutral-300 px-2.5 py-1 text-xs text-neutral-500">{ex.label}</button>
                ))}
              </div>
            </div>
          )}

        </section>
      )}

      {/* ── PLAN ── (chooser: pick a variant, then it becomes the day's todolist) */}
      {view === "plan" && (
        <PlanPanel plan={curPlan} stale={stale && !importantOnly} onRegenerate={generate} onBack={() => setView("day")}
          onApply={applyFlow}
          flexCount={flexCount} importantOnly={importantOnly} liteLoading={liteLoading} onToggleImportant={toggleImportant} />
      )}

      {/* ── MAP ── (works from the todolist; uses chosen flow or the time-ordered tasks) */}
      {view === "map" && (
        <section className="mt-4 flex flex-col gap-3 flow-rise" data-tour="map">
          <BackBar title={`เส้นทาง · ${fmtHeader(selectedDate)}`} onBack={() => setView("day")} />
          {activeSchedule.length > 0 ? (
            <>
              {!chosenVar && <div className="text-[11px] text-neutral-400">เรียงตามเวลาในงาน · กด “จัด flow” ให้ AI ปรับ buffer/ลำดับให้ดีขึ้น</div>}
              <FlowMap items={activeSchedule} coords={coordsByTask} focus={mapFocus} onFocus={setMapFocus} />
              <RouteSteps schedule={activeSchedule} focus={mapFocus} />
              {mapsUrl(activeSchedule) && (
                <a href={mapsUrl(activeSchedule)!} target="_blank" rel="noopener noreferrer"
                  className="flow-press flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--flow-ink)] py-3.5 text-center text-sm font-semibold text-white">
                  นำทางใน Google Maps <ArrowUpRight size={16} className="text-[var(--flow-lime)]" />
                </a>
              )}
            </>
          ) : <div className="text-sm text-neutral-400">ยังไม่มีงานให้แสดงเส้นทาง</div>}
        </section>
      )}

      {/* ── MONTH (zoom-out) ── */}
      {view === "month" && (
        <section className="mt-4 flex flex-col gap-3 flow-rise" data-tour="month">
          <BackBar title="กลับหน้าแรก" onBack={() => setView("agenda")} />
          <div className="flex items-center justify-between">
            <button onClick={() => shiftMonth(-1)} className="flow-press rounded-full border-[1.5px] border-neutral-200 p-1.5"><ChevronLeft size={18} /></button>
            <button onClick={() => setPickerOpen(true)} className="flow-press flex items-center gap-1 text-xl font-bold">{TH_MON_FULL[ym.m]} <span className="font-grotesk">{ym.y + 543}</span> <ChevronRight size={16} className="rotate-90 text-neutral-400" /></button>
            <button onClick={() => shiftMonth(1)} className="flow-press rounded-full border-[1.5px] border-neutral-200 p-1.5"><ChevronRight size={18} /></button>
          </div>
          <div className="text-xs text-neutral-500">แตะวันเพื่อดู/ใส่งานของวันนั้น · ขีดใต้วันคือความแน่น</div>
          <div key={`${ym.y}-${ym.m}`} className={`overflow-hidden ${slideDir >= 0 ? "flow-slide-next" : "flow-slide-prev"}`}>
            <MonthGrid year={ym.y} month={ym.m} load={monthLoad} status={monthStatus} selected={sel.m === ym.m && sel.y === ym.y ? sel.d : undefined} onPick={pickDay} labels={labelsOf(ym.y, ym.m)} />
          </div>
          <div className="flex flex-col gap-2 rounded-xl border-[1.5px] border-[var(--flow-ink)] p-3 text-sm">
            <div>
              <b>{fmtHeader(selectedDate)}</b>: {tasks.length ? <><span className="font-grotesk">{tasks.length}</span> งาน</> : "ยังว่าง"}
              {scoreByDay[selectedDate] != null && <> · คุมเวลาได้ <span className="font-grotesk font-semibold">{scoreByDay[selectedDate]}%</span></>}
              <button onClick={() => setView("day")} className="ml-2 text-xs font-semibold text-neutral-500 underline">เปิดดู</button>
            </div>
            <input value={labelByDay[selectedDate] ?? ""} maxLength={20}
              onChange={(e) => setLabelByDay((m) => ({ ...m, [selectedDate]: e.target.value }))}
              placeholder="ตั้งชื่อวันเอง (ทับที่ AI ตั้งให้)"
              className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs outline-none focus:border-[var(--flow-ink)] placeholder:text-neutral-400" />
          </div>
          <button data-tour="slot" onClick={() => setSlotOpen(true)} className="flow-press flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--flow-ink)] py-3.5 text-center text-sm font-semibold text-white">
            <Plus size={16} className="text-[var(--flow-lime)]" /> มีงานใหม่ หาวันให้
          </button>
        </section>
      )}

      {/* bottom bar - DAY: plan CTA + add FAB */}
      {view === "day" && !sheetOpen && !slotOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[420px] bg-gradient-to-t from-white via-white to-transparent px-4 pb-[calc(env(safe-area-inset-bottom)+0.9rem)] pt-4">
          <div className="flex items-center gap-2.5">
            <button data-tour="generate" onClick={() => (plan && !stale ? setView("plan") : generate())} disabled={loading || !tasks.length || needsReviewCount > 0}
              className="flow-press flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--flow-ink)] text-base font-semibold text-white disabled:opacity-40">
              {loading ? <>กำลังจัด <span className="font-grotesk">flow</span>...</> : <>{!plan ? <>จัด <span className="font-grotesk">flow</span> วันนี้</> : stale ? <>จัด <span className="font-grotesk">flow</span> ใหม่</> : <>ดู <span className="font-grotesk">flow</span> ที่วางไว้</>} <ArrowRight size={18} className="text-[var(--flow-lime)]" /></>}
            </button>
            <button onClick={() => openAddTo(selectedDate)} aria-label="เพิ่มงาน"
              className="flow-press flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-[var(--flow-ink)] shadow-[0_4px_16px_rgba(0,0,0,.12)]">
              <Plus size={26} />
            </button>
          </div>
        </div>
      )}

      {/* FAB - AGENDA: create a new day flow */}
      {view === "agenda" && !sheetOpen && !pickDayMode && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[420px]">
          <button data-tour="fab" onClick={() => setPickDayMode(true)} aria-label="สร้าง flow วันใหม่"
            className="flow-press pointer-events-auto absolute bottom-6 right-5 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--flow-ink)] text-white shadow-[0_8px_24px_rgba(0,0,0,.28)]">
            <Plus size={26} className="text-[var(--flow-lime)]" />
          </button>
        </div>
      )}

      {/* add/edit sheet */}
      <Sheet open={sheetOpen} onOpenChange={(o) => { setSheetOpen(o); if (!o) setEditingId(null); }}>
        <SheetContent side="bottom" style={{ paddingBottom: kbInset }} className="mx-auto max-w-[420px] rounded-t-3xl border-[var(--flow-ink)] bg-white p-0 text-[var(--flow-ink)] transition-[padding] duration-200 ease-out">
          <SheetHeader className="pb-1">
            <SheetTitle className="text-lg font-bold">{editingId ? "แก้ไขงาน" : `งานใหม่ · ${fmtHeader(selectedDate)}`}</SheetTitle>
            <SheetDescription className="sr-only">กรอกชื่องาน แล้วเปิดที่ไหน เมื่อไหร่ ความสำคัญ ตามต้องการ</SheetDescription>
          </SheetHeader>
          <div className="max-h-[75vh] overflow-y-auto px-4 pb-5">
            {sheetMode === "ai" ? (
              <TextTaskInput onParsed={(parsed) => { setTasks(parsed); setPlan(null); setSheetOpen(false); setSheetMode("form"); }} />
            ) : (
              <TaskInput
                onAdd={(t) => { setTasks([...tasks, t]); setSheetOpen(false); }}
                editing={editingId ? tasks.find((t) => t.id === editingId) ?? null : null}
                onSave={(t) => { setTasks(tasks.map((x) => (x.id === t.id ? t : x))); setSheetOpen(false); setEditingId(null); }}
                onCancel={() => { setSheetOpen(false); setEditingId(null); }} />
            )}
            {!editingId && (
              <button onClick={() => setSheetMode((v) => (v === "ai" ? "form" : "ai"))}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-300 py-2 text-xs font-medium text-neutral-500">
                <Sparkles size={13} /> {sheetMode === "ai" ? "กลับไปกรอกเอง" : "พิมพ์ทีเดียวหลายงาน ให้ AI แตกให้"}
              </button>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* follow-up chat: AI asks questions and revises the tasks */}
      <Sheet open={chatOpen} onOpenChange={setChatOpen}>
        <SheetContent side="bottom" style={{ paddingBottom: kbInset }} className="mx-auto flex h-[80vh] max-w-[420px] flex-col rounded-t-3xl border-[var(--flow-ink)] bg-white p-0 text-[var(--flow-ink)] transition-[padding] duration-200 ease-out">
          <SheetHeader className="border-b border-neutral-100 pb-3">
            <SheetTitle className="flex items-center gap-1.5 text-lg font-bold"><MessageCircle size={18} /> คุยกับ AI ปรับ flow</SheetTitle>
            <SheetDescription className="text-xs text-neutral-500">บอกบริบทเพิ่ม (ไปยังไง มีรถไหม ค้างคืนมั้ย) ให้ AI ปรับ/เติมงานให้</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-3">
            {chatMsgs.length === 0 && (
              <div className="flex flex-col gap-1.5 text-xs text-neutral-400">
                <div>ลองพิมพ์ เช่น:</div>
                {["ไปมุกดาหารด้วยรถตัวเอง ออกจากกรุงเทพได้", "งานนี้เลื่อนได้ ช่วยจัดให้ทันรับน้อง", "เพิ่มกินข้าวเที่ยงให้หน่อย"].map((s) => (
                  <button key={s} onClick={() => setChatInput(s)} className="self-start rounded-full border border-neutral-300 px-2.5 py-1 text-left text-neutral-500">{s}</button>
                ))}
              </div>
            )}
            {chatMsgs.map((m, i) => (
              <div key={i} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.role === "user" ? "self-end bg-[var(--flow-ink)] text-white" : "self-start bg-neutral-100"}`}>{m.content}</div>
            ))}
            {chatLoading && <div className="self-start rounded-2xl bg-neutral-100 px-3 py-2 text-sm text-neutral-400">กำลังคิด...</div>}
          </div>
          <div className="flex items-center gap-2 border-t border-neutral-100 p-3">
            <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") sendChat(); }}
              placeholder="พิมพ์บริบทเพิ่ม..." className="flex-1 rounded-full border-[1.5px] border-neutral-200 px-3.5 py-2 text-sm outline-none focus:border-[var(--flow-ink)]" />
            <button onClick={sendChat} disabled={!chatInput.trim() || chatLoading} aria-label="ส่ง"
              className="flow-press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--flow-ink)] text-white disabled:opacity-30"><Send size={16} className="text-[var(--flow-lime)]" /></button>
          </div>
        </SheetContent>
      </Sheet>

      {/* auto-check settings */}
      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent side="bottom" className="mx-auto max-w-[420px] rounded-t-3xl border-[var(--flow-ink)] bg-white p-0 text-[var(--flow-ink)]">
          <SheetHeader className="pb-1">
            <SheetTitle className="text-lg font-bold">การเช็คงานเสร็จ</SheetTitle>
            <SheetDescription className="sr-only">ตั้งค่าให้งานเช็คเสร็จอัตโนมัติเมื่อถึงเวลา/สถานที่</SheetDescription>
          </SheetHeader>
          <div className="flex max-h-[75vh] flex-col gap-4 overflow-y-auto px-4 pb-6">
            <div>
              <div className="mb-1.5 text-xs font-semibold text-neutral-500">ค่าเริ่มต้น (ใช้ทุกวัน)</div>
              <div className="flex flex-col gap-1.5">
                {(["manual", "time", "location", "both"] as AutoMode[]).map((m) => (
                  <button key={m} onClick={() => setAutoDefault(m)}
                    className={`flex items-center justify-between rounded-xl border-[1.5px] px-3 py-2.5 text-left text-sm ${autoDefault === m ? "border-[var(--flow-ink)] bg-neutral-50 font-semibold" : "border-neutral-200"}`}>
                    <span>{AUTO_LABEL[m]}</span>{autoDefault === m && <Check size={16} />}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold text-neutral-500">เฉพาะ {fmtHeader(selectedDate)}</div>
              <div className="flex flex-col gap-1.5">
                <button onClick={() => setAutoByDay((x) => { const n = { ...x }; delete n[selectedDate]; return n; })}
                  className={`flex items-center justify-between rounded-xl border-[1.5px] px-3 py-2.5 text-left text-sm ${autoByDay[selectedDate] == null ? "border-[var(--flow-ink)] bg-neutral-50 font-semibold" : "border-neutral-200"}`}>
                  <span>ตามค่าเริ่มต้น <span className="text-xs text-neutral-400">({AUTO_LABEL[autoDefault]})</span></span>{autoByDay[selectedDate] == null && <Check size={16} />}
                </button>
                {(["manual", "time", "location", "both"] as AutoMode[]).map((m) => (
                  <button key={m} onClick={() => setAutoByDay((x) => ({ ...x, [selectedDate]: m }))}
                    className={`flex items-center justify-between rounded-xl border-[1.5px] px-3 py-2.5 text-left text-sm ${autoByDay[selectedDate] === m ? "border-[var(--flow-ink)] bg-neutral-50 font-semibold" : "border-neutral-200"}`}>
                    <span>{AUTO_LABEL[m]}</span>{autoByDay[selectedDate] === m && <Check size={16} />}
                  </button>
                ))}
              </div>
            </div>
            {(autoMode === "time" || autoMode === "both") && selectedDate !== today && (
              <div className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-700">เช็คออโต้ตามเวลาจะทำงานเฉพาะ “วันนี้” จริง ๆ เท่านั้น</div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <SmartSlotSheet open={slotOpen} onOpenChange={setSlotOpen} monthLoad={monthLoad} />
      <GuidedTour />

      {/* month/year picker (iPhone-style) */}
      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)}>
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => setYm((s) => ({ ...s, y: s.y - 1 }))} className="flow-press rounded-full border-[1.5px] border-neutral-200 p-1.5"><ChevronLeft size={18} /></button>
          <span className="font-grotesk text-lg font-bold">{ym.y + 543}</span>
          <button onClick={() => setYm((s) => ({ ...s, y: s.y + 1 }))} className="flow-press rounded-full border-[1.5px] border-neutral-200 p-1.5"><ChevronRight size={18} /></button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {TH_MON_FULL.map((mn, i) => {
            const active = i === ym.m;
            const isThis = !!today && parts(today).y === ym.y && parts(today).m === i;
            return (
              <button key={i} onClick={() => { setYm((s) => ({ ...s, m: i })); setPickerOpen(false); }}
                className={`flow-press rounded-xl py-2.5 text-xs font-semibold ${active ? "bg-[var(--flow-ink)] text-white" : isThis ? "border-[1.5px] border-[var(--flow-lime)]" : "border border-neutral-200"}`}>{mn}</button>
            );
          })}
        </div>
      </Modal>

    </main>
  );
}

function BackBar({ title, onBack }: { title: ReactNode; onBack: () => void }) {
  return (
    <button onClick={onBack} className="flow-press -ml-1 flex items-center gap-1 self-start text-sm font-semibold text-neutral-600">
      <ChevronLeft size={18} /> {title}
    </button>
  );
}

// per-step route: depart / travel / arrive / dwell - computed from the schedule
function RouteSteps({ schedule, focus = -1 }: { schedule: { taskId: string; title: string; placeLabel: string; start: string; end: string; travelFromPrevMin: number }[]; focus?: number }) {
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    if (focus < 0) return;
    itemRefs.current[focus]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focus]);
  return (
    <ol className="flex flex-col gap-0">
      {schedule.map((it, i) => {
        const active = i === focus;
        return (
        <li key={it.taskId + i} ref={(el) => { itemRefs.current[i] = el; }}>
          {i > 0 && it.travelFromPrevMin > 0 && (
            <div className="flex items-center gap-1.5 py-1 pl-3.5 text-[11px] text-neutral-500">
              <span className="inline-block h-4 w-0.5 bg-[repeating-linear-gradient(#ccc_0_3px,transparent_3px_6px)]" />
              ออก <span className="font-grotesk">{fmtMin(toMin(it.start) - it.travelFromPrevMin)}</span> · ขับ ~<span className="font-grotesk">{it.travelFromPrevMin}</span> นาที
            </div>
          )}
          <div className={`flex items-start gap-2.5 rounded-xl border-[1.5px] px-3 py-2.5 transition-colors ${active ? "border-[var(--flow-ink)] bg-[#fbffe9] ring-2 ring-[var(--flow-lime)]" : "border-[var(--flow-ink)]"}`}>
            <span className="font-grotesk mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--flow-ink)] text-xs font-bold text-[var(--flow-lime)]">{i + 1}</span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{it.title}</div>
              <div className="text-[11px] text-neutral-500">{it.placeLabel}</div>
              <div className="mt-0.5 text-[11px] text-neutral-600">{i > 0 ? "ถึง" : "เริ่ม"} ~<span className="font-grotesk">{it.start}</span> · อยู่ถึง <span className="font-grotesk">{it.end}</span></div>
            </div>
          </div>
        </li>
        );
      })}
    </ol>
  );
}

function PlanPanel({ plan, stale, onRegenerate, onBack, onApply, flexCount, importantOnly, liteLoading, onToggleImportant }:
  { plan: PlanResult | null; stale?: boolean; onRegenerate?: () => void; onBack: () => void; onApply: (v: "A" | "B") => void;
    flexCount: number; importantOnly: boolean; liteLoading: boolean; onToggleImportant: (on: boolean) => void }) {
  const [variant, setVariant] = useState<"A" | "B">("B");
  const isFallback = !!(plan as unknown as { _fallback?: boolean })?._fallback;
  const cur: PlanVariant | undefined = plan?.plans[variant];
  return (
    <section className="mt-4 flex flex-col gap-3 pb-24" data-tour="plan">
      <BackBar title={<><span className="font-grotesk">flow</span> ของวันนี้</>} onBack={onBack} />
      {liteLoading && <div className="text-[11px] text-neutral-400">กำลังจัด flow ใหม่แบบตัดงานสำคัญน้อย...</div>}
      {!plan ? <div className="text-sm text-neutral-400">ยังไม่มี flow กดจัดก่อน</div> : !cur ? null : (
        <>
          {stale && (
            <button onClick={onRegenerate} className="flow-press flex items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-amber-400 bg-amber-50 py-2 text-xs font-semibold text-amber-700">
              <RefreshCw size={13} /> งานเปลี่ยนไปแล้ว แผนนี้อาจไม่ตรง แตะเพื่อวางแผนใหม่
            </button>
          )}
          {isFallback && <div className="flow-fade text-[10px] text-neutral-400">โหมดสาธิต (offline)</div>}

          <div className="flow-rise" data-tour="ab">
            <Segmented value={variant} onChange={setVariant} size="lg"
              options={[
                { value: "B", label: <>เครียดน้อยสุด <span className="font-grotesk text-xs opacity-70">{plan.plans.B.controlScore}%</span></> },
                { value: "A", label: <>เร็วสุด <span className="font-grotesk text-xs opacity-70">{plan.plans.A.controlScore}%</span></> },
              ]} />
          </div>

          <div className="flow-rise" style={{ animationDelay: "120ms" }}>
            <ScoreCard controlScore={cur.controlScore} freeTimeMin={cur.freeTimeMin} tip={plan.tip}
              schedule={cur.schedule} riskPoints={cur.riskPoints}
              planLabel={variant === "B" ? "แผนเครียดน้อยสุด" : "แผนเร็วสุด"}
              altPlan={{
                label: variant === "B" ? "แผนเร็วสุด" : "แผนเครียดน้อยสุด",
                score: plan.plans[variant === "B" ? "A" : "B"].controlScore,
                onSwitch: () => setVariant((v) => (v === "B" ? "A" : "B")),
              }} />
          </div>

          {flexCount > 0 && (
            <button onClick={() => onToggleImportant(!importantOnly)}
              className={`flow-press flex items-center justify-between rounded-xl border-[1.5px] px-3 py-2.5 text-sm ${importantOnly ? "border-[var(--flow-lime)] bg-[#fbffe9]" : "border-neutral-200"}`}>
              <span className="font-medium">เอาเฉพาะงานสำคัญ <span className="text-xs text-neutral-500">(ตัด {flexCount} งานยืดได้)</span></span>
              <span className={`relative h-5 w-9 rounded-full transition-colors ${importantOnly ? "bg-[var(--flow-ink)]" : "bg-neutral-300"}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${importantOnly ? "left-[18px]" : "left-0.5"}`} />
              </span>
            </button>
          )}

          <Timeline items={cur.schedule} riskPoints={cur.riskPoints} />
          <p className="flow-fade text-xs leading-relaxed text-neutral-600" style={{ animationDelay: "320ms" }}>{plan.summary}</p>

          {/* sticky apply bar — always reachable without scrolling to the bottom */}
          <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[420px] bg-gradient-to-t from-white via-white to-transparent px-4 pb-[calc(env(safe-area-inset-bottom)+0.9rem)] pt-4">
            <button onClick={() => onApply(variant)} className="flow-press flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--flow-ink)] text-base font-semibold text-white">
              ใช้แผน{variant === "B" ? "เครียดน้อยสุด" : "เร็วสุด"}นี้ สร้าง flow <ArrowRight size={18} className="text-[var(--flow-lime)]" />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
