"use client";
import { useEffect } from "react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";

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
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem("flow_tour_done")) {
      const t = setTimeout(() => { startTour(); localStorage.setItem("flow_tour_done", "1"); }, 700);
      return () => clearTimeout(t);
    }
  }, []);
  return null;
}
