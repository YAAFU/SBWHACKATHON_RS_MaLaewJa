# Flow — Design Spec

> **ทีม:** CAIRO (โฟลว์ตามฟีล) · **Track:** PEOPLE · **งาน:** HacKaTech ศึกชิงเก้าอี้ผู้ว่า กทม.69
> **Tagline:** ให้คนกรุงเทพคุมวันของตัวเอง ก่อนที่เมืองจะคุมเรา
> **Date:** 2026-06-08 · **Deadline ส่ง concept+prototype:** 2026-06-11

---

## 1. Problem & Insight

คนวัยทำงาน กทม. เครียดสะสมจากบริหารเวลาไม่ได้ — งานเยอะ หลายที่ ความรับผิดชอบสูง แต่ขาดระบบจัดการที่ดี

**Insight หลัก (จากงานวิจัย):** กลุ่มที่เรียนเทคนิคบริหารเวลา *ทำงานสำเร็จไม่ต่างจากกลุ่มปกติมาก* แต่ **เครียดน้อยกว่าชัดเจน** เพราะ "รู้สึกคุมเวลาได้ ไม่ใช่ปล่อยให้เวลาคุมเขา"

→ **Flow ขายความรู้สึกคุม ไม่ใช่ขาย productivity** ทุก feature ออกแบบให้ผู้ใช้รู้สึกควบคุมวันของตัวเองได้ (Control Score เป็น metric กลาง)

**ผู้ใช้เป้าหมาย:** คนวัยทำงาน กทม. ที่งานแน่น เครียดสะสม ต้องการจัดตารางแบบมีระบบ

## 2. Solution

AI ผู้ช่วยวางแผนวัน — เหมือน Google Maps แต่สำหรับ "ชีวิตการทำงาน" ผู้ใช้ใส่ list งาน + สถานที่ + เวลา + ความสำคัญ → Claude วาง timeline ที่ optimize แล้ว พร้อม route เดินทาง, จุดเสี่ยงเครียด, แผนสำรอง A/B, และคะแนนคุมเวลา ขยายเป็นมุมมองทั้งเดือนเพื่อหาช่องลงงานใหม่

## 3. Core Features (Must-have, demo ได้ใน 2 วัน)

| # | Feature | ทำอะไร |
|---|---------|--------|
| 1 | **Task + Location Input** | ใส่งาน: ชื่อ, สถานที่, เวลา/deadline, ระยะเวลา, ความสำคัญ |
| 2 | **Auto Schedule Generator** | Claude เรียงงานตาม deadline + travel time + buffer |
| 3 | **Route / Buffer Planner** | MapLibre แสดง pin สถานที่ + route + เวลาเดินทางประมาณ |
| 4 | **Risk / Stress Score** | จุดไหนแน่นเสี่ยงพัง + Control Score (%) |
| 5 | **Plan A / B** | A = เร็วสุด, B = เครียดน้อยสุด (Claude gen พร้อมกัน 1 call) |
| 6 | **AI Summary** | สรุปแผนเป็นภาษาคน |
| 7 | **Month Calendar + Smart Slot** | ปฏิทินทั้งเดือน + heat ความแน่นต่อวัน · งานใหม่เข้า → Claude แนะวัน/เวลาที่ควรลง |
| 8 | **Guided Tour** | เปิดครั้งแรก spotlight ทีละจุด (Input→Plan→Risk→Map→Month) อธิบาย concept ทีละ step แล้วปล่อยให้ผู้ใช้เล่นเองได้ทั้ง product |

> **ขอบเขต:** ทำเป็น full working product ที่ implement AI จริง (Claude) ไม่ใช่ mockup — แต่เป้าหมายคือสื่อ concept ให้กรรมการเข้าใจและทดลองเล่นเองได้ ไม่ต้องครบ production 100%

**Nice-to-have (ถ้าทัน):** Export to Google Calendar · Open Data dashboard (ภาพรวมเวลาเดินทางเมือง)

## 4. Design System (CI)

ทิศทาง **Mono Editorial** — มินิมอล ติส แตกต่าง แต่ใช้ง่าย แรงบันดาลใจ civic-minimal แบบ CI กทม.

- **สี:** ขาว `#fff` / ดำ `#111` / accent เดียว neon lime `#d6ff3f` · เทา neutral สำหรับ secondary
- **Type:** type ใหญ่ editorial · มุมเล็ก (radius ~12px) · เว้นที่จัด · เส้นขอบ 1.5px ดำ
- **Font (กฎเหล็ก):**
  - **ข้อความไทยทั้งหมด → MiSans Thai** (self-host woff2 ที่ `/public/fonts`, weight 400/500/600/700)
  - **latin / ตัวเลข / สัญลักษณ์ → Space Grotesk** (เช่น `flow_`, `→`, `12:00`, `78%`)
  - **ห้าม** ใช้ Space Grotesk เรนเดอร์อักษรไทยเด็ดขาด
- **Components:** shadcn/ui + Tailwind · **mobile-first** (ออกแบบ 360–400px ก่อน แล้วค่อย scale)
- **Logo/wordmark:** `flow_` — lowercase, Space Grotesk bold, `_` สี lime

## 5. Screens (mobile-first)

1. **① Input** — wordmark + วันที่ · หัวข้อใหญ่ "มีอะไรต้องทำวันนี้บ้าง?" · list งาน (card ขอบดำ) · ปุ่มเพิ่มงาน · pill เลือกความสำคัญ · CTA ดำ "วางแผนวันให้ฉัน →"
2. **② Plan + Risk** — Control Score chip · toggle Plan A/B · timeline แนวตั้ง (เวลา | event card) · travel buffer เส้นประ · จุดเสี่ยง = card ดำ accent lime
3. **③ Map + Score** — MapLibre monochrome + pin เลข + route line · score card (Control % + เวลาว่าง + bar) · tip ปรับแผน
4. **④ Month Calendar** — grid เดือน · แต่ละวันมี dot/heat ตามความแน่น · แตะวัน → plan วันนั้น · ปุ่ม "+ มีงานใหม่" → Smart Slot แนะวัน/เวลา

## 6. Architecture

```
[mobile web] React (Next.js app router)
   │  state: tasks[], monthPlan{}
   ▼
POST /api/plan        ── single-day: คืน schedule+risk+plans A/B+summary
POST /api/smart-slot  ── multi-day: รับงานใหม่+เดือนปัจจุบัน → คืน slot แนะนำ
   │
   ▼  Anthropic Claude API (structured JSON output)
   │  ANTHROPIC_API_KEY (env, server-side only — ไม่ leak ฝั่ง client)
   ▼
UI: Timeline · MapLibre(CARTO monochrome, no-key) · ScoreCard · MonthGrid
```

### Components (แยกชัด, test เดี่ยวได้)
- `TaskInput` / `TaskList` — จัดการ input งาน (state)
- `app/api/plan/route.ts` — เรียก Claude, validate + คืน `PlanResult` JSON
- `app/api/smart-slot/route.ts` — เรียก Claude, คืน `SlotSuggestion[]`
- `Timeline` — render schedule + buffer + risk point
- `FlowMap` — MapLibre wrapper: รับ stops[] → pin + route; SVG fallback ถ้า map โหลดไม่ขึ้น
- `ScoreCard` — Control Score + เวลาว่าง + tip
- `MonthGrid` — ปฏิทิน + heat ต่อวัน + tap → day plan
- `SmartSlotSheet` — ใส่งานใหม่ → แสดง slot แนะนำ
- `GuidedTour` — coachmark spotlight (driver.js) ทีละ step; รัน auto ครั้งแรก, มีปุ่ม "ดูทัวร์อีกครั้ง"; จบแล้ว state ปกติ เล่นเองได้

### Data shapes (คงที่ — เป็น schema ให้ Claude)
```ts
type Task = { id; title; place; lat?; lng?; durationMin; fixedTime?|deadline?; priority: 'high'|'normal'|'flex' }
type PlanResult = {
  plans: { A: ScheduleItem[]; B: ScheduleItem[] };   // A=เร็วสุด, B=เครียดน้อยสุด
  riskScore: number; riskPoints: { time; reason }[];
  controlScore: number; freeTimeMin: number;
  summary: string; tip: string;
}
type ScheduleItem = { taskId; start; end; travelFromPrevMin; placeLabel }
type SlotSuggestion = { date; start; end; reason; resultingControlScore }
```

## 7. Tech Stack
Next.js (app router) · TypeScript · Tailwind · shadcn/ui · MapLibre GL JS + CARTO basemap (no-key) · **Anthropic SDK (`@anthropic-ai/sdk`, Claude) — implement AI จริง, มี token แล้ว** · driver.js (guided tour) · deploy Vercel

## 8. Demo Scenario
0. เปิดครั้งแรก → Guided Tour spotlight พา concept ทีละจุด แล้วปล่อยให้เล่นเอง
1. กรรมการเห็นจอ Input — กรอกเคสจริง: ออฟฟิศ 12:00, คุยน้อง 20:00 บ้าน, ทำงานต่อ 00:00 ออฟฟิศ
2. กด "วางแผนวันให้ฉัน" → timeline + buffer ขึ้นใน ~2-3 วิ
3. โชว์จุดเสี่ยงเครียดช่วงดึก → toggle Plan B (เครียดน้อยสุด) เห็น Control Score ขยับขึ้น
4. เปิด Map — เห็น route 3 จุด + เวลาเดินทาง
5. เปิด Month — กด "มีงานใหม่" ใส่ประชุม 2 ชม → Flow แนะวัน/เวลาที่เครียดน้อยสุด

## 9. Acceptance Criteria
- ผู้ใช้เพิ่ม/ลบงานได้, กรอกสถานที่+เวลาได้
- กดวางแผน → ได้ timeline เรียงถูกตาม fixed time/deadline + buffer
- Risk point + Control Score แสดงผล, toggle A/B เปลี่ยนผลได้
- Map แสดง pin + route ตามสถานที่
- Month grid แสดง heat, Smart Slot คืนวัน/เวลาแนะนำได้

## 10. Risks & Fallback
- **Claude API ล่ม/ช้า** → static `PlanResult` JSON ตัวอย่าง demo ได้ (มี mock fixture)
- **MapLibre/tile โหลดไม่ขึ้น** → SVG mock map fallback (pin + เส้นตรง)
- **เวลาไม่พอ** → ตัด Month Calendar + Smart Slot ก่อน (เหลือ single-day planner = MVP ขั้นต่ำที่ยัง demo ได้)
- **Key leak** → ANTHROPIC_API_KEY อยู่ server-side (API route) เท่านั้น ไม่ส่งไป client

## 11. 2-Day Implementation Plan (สรุป)
- **Day1 เช้า:** scaffold Next.js+Tailwind+shadcn, ลง MiSans+Space Grotesk, CI tokens, หน้า Input
- **Day1 บ่าย:** `/api/plan` + Claude + Timeline + Risk/Score
- **Day1 เย็น:** FlowMap (MapLibre) + integrate, Plan A/B toggle
- **Day2 เช้า:** Month Calendar + Smart Slot + `/api/smart-slot`
- **Day2 บ่าย:** Guided Tour (driver.js), polish CI, fallback/mock, เตรียม demo + pitch
```
```
