"use client";
import { useEffect, useState } from "react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";

const SEEN_KEY = "flow_tour_seen";

export function startTour() {
  const d = driver({
    showProgress: true,
    nextBtnText: "ต่อ",
    prevBtnText: "ย้อน",
    doneBtnText: "เริ่มเล่นเลย",
    steps: [
      { element: "[data-tour=input]", popover: { title: "①ใส่งานของวันนี้", description: "พิมพ์งาน สถานที่ เวลา ความสำคัญ — ใส่ชีวิตจริงเข้าไปได้เลย" } },
      { element: "[data-tour=generate]", popover: { title: "②ให้ AI วางแผน", description: "Flow จะจัดตาราง + เวลาเดินทาง + buffer ให้อัตโนมัติ" } },
      { element: "[data-tour=nav-plan]", popover: { title: "③ดูแผน + เลือกสไตล์", description: "แท็บ \"แผน\" — ไทม์ไลน์ทั้งวัน เลือกได้ระหว่างเร็วสุด หรือ เครียดน้อยสุด" } },
      { element: "[data-tour=nav-map]", popover: { title: "④ดู route", description: "แท็บ \"แผนที่\" — เห็นเส้นทางเดินทางทั้งวันบนแผนที่" } },
      { element: "[data-tour=nav-month]", popover: { title: "⑤ทั้งเดือน + งานใหม่", description: "แท็บ \"เดือน\" — งานใหม่เข้ามา? Flow หาช่องลงให้ที่เครียดน้อยสุด" } },
    ],
  });
  d.drive();
}

export function GuidedTour() {
  const [open, setOpen] = useState(false);
  const [dontShow, setDontShow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem(SEEN_KEY)) {
      const t = setTimeout(() => setOpen(true), 500);
      return () => clearTimeout(t);
    }
  }, []);

  function close(start: boolean) {
    if (dontShow) { try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* ignore */ } }
    setOpen(false);
    if (start) setTimeout(() => startTour(), 250);
  }

  if (!open) return null;
  return (
    <>
      <div className="fixed inset-0 z-[60] mx-auto max-w-[420px] bg-black/40" onClick={() => close(false)} />
      <div className="fixed inset-x-0 top-1/2 z-[61] mx-auto max-w-[360px] -translate-y-1/2 px-5">
        <div className="flow-pop rounded-2xl border-[1.5px] border-[var(--flow-ink)] bg-white p-5 shadow-[0_12px_40px_rgba(0,0,0,.18)]">
          <div className="font-grotesk text-2xl font-bold tracking-tight">flow<span className="text-[var(--flow-lime)]">_</span></div>
          <h2 className="mt-2 text-lg font-bold leading-tight">ดูทัวร์สั้น ๆ ก่อนเริ่มมั้ย?</h2>
          <p className="mt-1 text-sm text-neutral-600">พา 5 สเต็ป รู้จัก Flow ใน 20 วินาที — ใส่งาน → ให้ AI วางแผน → ดูเส้นทาง → ทั้งเดือน</p>

          <label className="mt-3 flex items-center gap-2 text-xs text-neutral-500">
            <input type="checkbox" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)}
              className="h-4 w-4 accent-[var(--flow-ink)]" />
            ไม่ต้องแสดงอีก
          </label>

          <div className="mt-4 flex gap-2">
            <button onClick={() => close(false)} className="flow-press flex-1 rounded-xl border-[1.5px] border-[var(--flow-ink)] py-2.5 text-sm font-semibold">ข้ามไปเลย</button>
            <button onClick={() => close(true)} className="flow-press flex-[1.4] rounded-xl bg-[var(--flow-ink)] py-2.5 text-sm font-semibold text-white">ดูทัวร์</button>
          </div>
        </div>
      </div>
    </>
  );
}
