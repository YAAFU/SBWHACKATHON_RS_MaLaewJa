import { NextRequest, NextResponse } from "next/server";
import { client, MODEL, extractJson } from "@/lib/claude";
import { PlanResultSchema, TaskSchema } from "@/lib/types";
import { FALLBACK_PLAN } from "@/lib/fixtures";
import { z } from "zod";

export const runtime = "nodejs";

const SYSTEM = `คุณคือ Flow ผู้ช่วยวางแผนวันสำหรับคนทำงานในกรุงเทพฯ
หลักคิด: ช่วยให้ผู้ใช้ "รู้สึกคุมเวลาได้" เพื่อลดความเครียด (อ้างอิงงานวิจัยว่าความรู้สึกควบคุมลดความเครียดได้มากกว่าผลงานที่เพิ่มขึ้น)
รับ list งาน (ชื่อ สถานที่ ระยะเวลา เวลาตายตัว/เดดไลน์ ความสำคัญ) แล้วจัดตาราง 1 วัน
ต้องคำนวณเวลาเดินทางระหว่างสถานที่ในกรุงเทพแบบสมจริง (รถติด เผื่อ buffer) และเรียงงานตามเวลาตายตัว/เดดไลน์
สร้าง 2 แผน: A = เร็วสุด (กระชับ ทำเสร็จไว), B = เครียดน้อยสุด (เว้น buffer มากขึ้น เลี่ยงช่วงแน่น)
ระบุจุดเสี่ยงเครียด, controlScore (0-100 ความรู้สึกคุมได้), freeTimeMin, summary + tip ภาษาไทยแบบเป็นกันเอง
ตอบกลับเป็น JSON เท่านั้น ตาม schema ที่กำหนด ห้ามมีข้อความอื่นนอก JSON`;

function userPrompt(tasks: unknown) {
  return `งานวันนี้ (JSON): ${JSON.stringify(tasks)}

ตอบเป็น JSON ตาม schema นี้เท่านั้น:
{"plans":{"A":[{"taskId","title","placeLabel","start":"HH:MM","end":"HH:MM","travelFromPrevMin":number}],"B":[...]},
"riskScore":number,"riskPoints":[{"time","reason"}],"controlScore":number,"freeTimeMin":number,"summary":string,"tip":string}`;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const tasks = z.array(TaskSchema).safeParse(body?.tasks);
  if (!tasks.success) return NextResponse.json({ error: "invalid tasks" }, { status: 400 });
  try {
    const msg = await client().messages.create({
      model: MODEL, max_tokens: 2000, system: SYSTEM,
      messages: [{ role: "user", content: userPrompt(tasks.data) }],
    });
    const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const parsed = PlanResultSchema.parse(extractJson(text));
    return NextResponse.json(parsed);
  } catch (e) {
    // demo must survive: fall back to fixture
    return NextResponse.json({ ...FALLBACK_PLAN, _fallback: true });
  }
}
