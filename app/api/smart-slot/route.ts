import { NextRequest, NextResponse } from "next/server";
import { client, MODEL } from "@/lib/claude";
import { SlotSuggestionSchema } from "@/lib/types";
import { FALLBACK_SLOTS } from "@/lib/fixtures";
import { z } from "zod";

export const runtime = "nodejs";

function extractArray(text: string): unknown {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end === -1) throw new Error("no JSON array in model output");
  return JSON.parse(text.slice(start, end + 1));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const newTask = body?.newTask; const monthLoad = body?.monthLoad ?? {};
  if (!newTask?.title || !newTask?.durationMin) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const system = `คุณคือ Flow ช่วยหาช่องเวลาลงงานใหม่ในเดือน มิ.ย. 2026 โดยเลี่ยงวันที่แน่นอยู่แล้ว เลือกวันที่ผู้ใช้จะเครียดน้อยสุดและคุมเวลาได้ดีสุด ตอบ JSON array เท่านั้น ห้ามมีข้อความอื่น`;
  const prompt = `งานใหม่: ${JSON.stringify(newTask)}
ภาระต่อวัน (วันที่→0..1): ${JSON.stringify(monthLoad)}
แนะนำ 2-3 ช่อง ตอบ JSON array เท่านั้น: [{"date":"YYYY-MM-DD","start":"HH:MM","end":"HH:MM","reason":string,"resultingControlScore":number}]`;
  try {
    const msg = await client().messages.create({ model: MODEL, max_tokens: 1200, system, messages: [{ role: "user", content: prompt }] });
    const text = msg.content.map(b => (b.type === "text" ? b.text : "")).join("");
    const arr = z.array(SlotSuggestionSchema).parse(extractArray(text));
    return NextResponse.json(arr);
  } catch {
    return NextResponse.json(FALLBACK_SLOTS);
  }
}
