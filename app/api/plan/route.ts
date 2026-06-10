import { NextRequest, NextResponse } from "next/server";
import { client, MODEL, extractJson } from "@/lib/claude";
import { PlanResultSchema, TaskSchema, type Task } from "@/lib/types";
import { FALLBACK_PLAN } from "@/lib/fixtures";
import { controlBreakdown, freeTimeMin } from "@/lib/score";
import { durationTable } from "@/lib/osrm";
import { z } from "zod";

export const runtime = "nodejs";

const SYSTEM = `คุณคือ Flow ผู้ช่วยวางแผนวันสำหรับคนทำงานในกรุงเทพฯ
หลักคิด: ช่วยให้ผู้ใช้ "รู้สึกคุมเวลาได้" เพื่อลดความเครียด (อ้างอิงงานวิจัยว่าความรู้สึกควบคุมลดความเครียดได้มากกว่าผลงานที่เพิ่มขึ้น)
รับ list งาน (ชื่อ สถานที่ ระยะเวลา เวลาตายตัว/เดดไลน์ ความสำคัญ) แล้วจัดตาราง 1 วัน
ต้องคำนวณเวลาเดินทางระหว่างสถานที่ในกรุงเทพแบบสมจริง (รถติด เผื่อ buffer) และเรียงงานตามเวลาตายตัว/เดดไลน์
สร้าง 2 แผน:
- A = เร็วสุด (กระชับ ทำเสร็จไว เว้น buffer น้อย) → controlScore ต่ำกว่า, riskScore สูงกว่า, จุดเสี่ยงมักมากกว่า
- B = เครียดน้อยสุด (เว้น buffer มากขึ้น เลี่ยงช่วงแน่น) → controlScore สูงกว่า, riskScore ต่ำกว่า, จุดเสี่ยงน้อยกว่า
แต่ละแผนมี controlScore (0-100 ความรู้สึกคุมได้) freeTimeMin riskScore (0-100) และ riskPoints ของตัวเอง - B ต้อง controlScore สูงกว่า A เสมอ (สะท้อนว่าผ่อนคลายกว่า)
summary + tip เป็นภาพรวมเปรียบเทียบ 2 แผน ภาษาไทยเป็นกันเอง
ใน summary/tip ห้ามเรียก "แผน A" หรือ "แผน B" - ให้เรียก "แผนเร็วสุด" และ "แผนเครียดน้อยสุด" เท่านั้น
ถ้ามีช่องว่างยาวระหว่างงาน ให้บอกใน tip ว่าพักได้ช่วงไหน (ระบุเวลา)
ตอบกลับเป็น JSON เท่านั้น ตาม schema ที่กำหนด ห้ามมีข้อความอื่นนอก JSON`;

function userPrompt(tasks: Task[], travelBlock: string) {
  return `งานวันนี้ (JSON): ${JSON.stringify(tasks)}
${travelBlock}
จัดตารางทั้ง 2 แผน (A=เร็วสุด, B=เครียดน้อยสุด) พร้อมจุดเสี่ยง คะแนนคุมเวลา สรุป และทิป`;
}

// Build a real driving-time matrix (minutes, OSRM + Bangkok traffic factor)
// between the tasks' marked locations so Claude plans with true travel times.
async function travelMatrix(tasks: Task[]): Promise<string> {
  const located = tasks.filter((t) => t.lat != null && t.lng != null);
  if (located.length < 2) return "";
  const { durations } = await durationTable(located.map((t) => ({ lat: t.lat!, lng: t.lng! })));
  const labels = located.map((t, i) => `[${i}] ${t.title} @ ${t.place}`);
  const rows = located.map((_, i) =>
    located.map((_, j) => `${i}->${j}:${durations[i]?.[j] ?? "?"}น`).join("  "),
  );
  return `\nเวลาเดินทางขับรถจริง (นาที รวมรถติด กทม.) ระหว่างสถานที่:\n${labels.join("\n")}\nเมทริกซ์:\n${rows.join("\n")}\nใช้ตัวเลขนี้เป็น travelFromPrevMin ตามลำดับที่จัด ห้ามเดาเอง\n`;
}

// JSON Schema for structured outputs - forces the API to return valid,
// schema-conformant JSON so the model can never produce malformed JSON
// (e.g. unescaped quotes inside Thai strings, which broke text parsing before).
const SCHED = {
  type: "object",
  additionalProperties: false,
  properties: {
    taskId: { type: "string" },
    title: { type: "string" },
    placeLabel: { type: "string" },
    start: { type: "string" },
    end: { type: "string" },
    travelFromPrevMin: { type: "number" },
  },
  required: ["taskId", "title", "placeLabel", "start", "end", "travelFromPrevMin"],
};
const RISK = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    properties: { time: { type: "string" }, reason: { type: "string" } },
    required: ["time", "reason"],
  },
};
const VARIANT = {
  type: "object",
  additionalProperties: false,
  properties: {
    schedule: { type: "array", items: SCHED },
    controlScore: { type: "number" },
    freeTimeMin: { type: "number" },
    riskScore: { type: "number" },
    riskPoints: RISK,
  },
  required: ["schedule", "controlScore", "freeTimeMin", "riskScore", "riskPoints"],
};
const PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    plans: {
      type: "object",
      additionalProperties: false,
      properties: { A: VARIANT, B: VARIANT },
      required: ["A", "B"],
    },
    summary: { type: "string" },
    tip: { type: "string" },
  },
  required: ["plans", "summary", "tip"],
};

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const tasks = z.array(TaskSchema).safeParse(body?.tasks);
  if (!tasks.success) return NextResponse.json({ error: "invalid tasks" }, { status: 400 });
  try {
    const travelBlock = await travelMatrix(tasks.data);
    const msg = await client().messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: SYSTEM,
      // structured outputs: guaranteed-valid JSON matching PLAN_SCHEMA
      output_config: { format: { type: "json_schema", schema: PLAN_SCHEMA } },
      messages: [{ role: "user", content: userPrompt(tasks.data, travelBlock) }],
    });
    const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    if (msg.stop_reason === "max_tokens") console.error("[plan] response hit max_tokens (truncated JSON)");
    const parsed = PlanResultSchema.parse(extractJson(text));
    // override the model's scores with the deterministic formula so the
    // numbers users see are explainable (matches the breakdown in ScoreCard)
    for (const k of ["A", "B"] as const) {
      const v = parsed.plans[k];
      v.controlScore = controlBreakdown(v.schedule, v.riskPoints).score;
      v.freeTimeMin = freeTimeMin(v.schedule);
    }
    return NextResponse.json(parsed);
  } catch (e) {
    // demo must survive: fall back to fixture - but log WHY so we can fix it
    console.error("[plan] falling back:", e instanceof Error ? e.message : e);
    return NextResponse.json({ ...FALLBACK_PLAN, _fallback: true });
  }
}
