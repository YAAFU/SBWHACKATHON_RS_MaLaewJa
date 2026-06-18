import { NextRequest, NextResponse } from "next/server";
import { client, MODEL_FAST, extractJson } from "@/lib/claude";
import { z } from "zod";

export const runtime = "nodejs";

const ParsedTaskSchema = z.object({
  title: z.string(),
  place: z.string(),          // "" if unknown
  durationMin: z.number(),
  fixedTime: z.string(),      // "HH:MM" or ""
  priority: z.enum(["high", "normal", "flex"]),
  needsReview: z.boolean(),   // true when time/place/duration was unclear
  note: z.string(),           // what's unclear, in Thai ("" if fine)
});

const TASKS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    tasks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          place: { type: "string" },
          durationMin: { type: "number" },
          fixedTime: { type: "string" },
          priority: { type: "string", enum: ["high", "normal", "flex"] },
          needsReview: { type: "boolean" },
          note: { type: "string" },
        },
        required: ["title", "place", "durationMin", "fixedTime", "priority", "needsReview", "note"],
      },
    },
  },
  required: ["tasks"],
};

const SYSTEM = `คุณคือ Flow ผู้ช่วยแปลงข้อความอธิบายวันหนึ่งของผู้ใช้ ให้กลายเป็นรายการงาน (tasks)
- แต่ละงาน: title (สั้นกระชับ), place (ย่าน/สถานที่ในกรุงเทพ ถ้าระบุ ไม่งั้นใส่ ""), durationMin (นาที ถ้าไม่ระบุให้ประมาณตามชนิดงาน), fixedTime ("HH:MM" ถ้าระบุเวลา ไม่งั้น ""), priority (high/normal/flex)
- needsReview = true ถ้าเวลาหรือสถานที่หรือระยะเวลาไม่ชัด/ขาด แล้วใส่ note ภาษาไทยบอกว่าต้องเช็กอะไร (เช่น "ไม่ระบุเวลา", "ไม่รู้สถานที่")
- ถ้าทุกอย่างชัดเจน needsReview=false, note=""
ตอบเป็น JSON ตาม schema เท่านั้น`;

export async function POST(req: NextRequest) {
  const text = String((await req.json().catch(() => ({})))?.text ?? "").trim();
  if (text.length < 3) return NextResponse.json({ error: "empty" }, { status: 400 });
  try {
    const msg = await client().messages.create({
      model: MODEL_FAST,
      max_tokens: 4000,
      system: SYSTEM,
      output_config: { format: { type: "json_schema", schema: TASKS_SCHEMA } },
      messages: [{ role: "user", content: `ข้อความของผู้ใช้:\n${text}\n\nแปลงเป็นรายการงาน` }],
    });
    const out = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const parsed = z.object({ tasks: z.array(ParsedTaskSchema) }).parse(extractJson(out));
    return NextResponse.json(parsed);
  } catch (e) {
    console.error("[parse] failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "parse_failed" }, { status: 502 });
  }
}
