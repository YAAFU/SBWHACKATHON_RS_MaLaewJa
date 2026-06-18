import { z } from "zod";

export const PrioritySchema = z.enum(["high", "normal", "flex"]);

export const TaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  place: z.string(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  durationMin: z.number().optional(), // undefined = let AI estimate
  fixedTime: z.string().optional(),   // "HH:MM"
  deadline: z.string().optional(),    // "HH:MM"
  lockTime: z.boolean().optional(),   // anchor: keep fixedTime exactly, AI must not move it
  priority: PrioritySchema,
  needsReview: z.boolean().optional(), // true when AI text-parse was unsure
  note: z.string().optional(),         // what's unclear (for review)
  done: z.boolean().optional(),        // checked off in the todolist
  aiAdded: z.boolean().optional(),     // task inserted by the AI planner (travel/meal/etc)
});

// how a task gets checked off: manually, auto when its time passes, auto on arrival, or both
export type AutoMode = "manual" | "time" | "location" | "both";

export const ScheduleItemSchema = z.object({
  taskId: z.string(),
  title: z.string(),
  placeLabel: z.string(),
  start: z.string(),                  // "HH:MM"
  end: z.string(),
  travelFromPrevMin: z.number(),
  aiAdded: z.boolean().optional(),    // true when the planner inserted this step (travel/meal/etc)
});

export const RiskPointSchema = z.object({ time: z.string(), reason: z.string() });

// Each plan variant carries its OWN score/risk so the A/B toggle shows
// genuinely different numbers (B=เครียดน้อยสุด → higher control, A=เร็วสุด → lower).
export const PlanVariantSchema = z.object({
  schedule: z.array(ScheduleItemSchema),
  controlScore: z.number(),   // 0-100
  freeTimeMin: z.number(),
  riskScore: z.number(),
  riskPoints: z.array(RiskPointSchema),
});

export const PlanResultSchema = z.object({
  plans: z.object({ A: PlanVariantSchema, B: PlanVariantSchema }),
  summary: z.string(),
  tip: z.string(),
});

export const SlotSuggestionSchema = z.object({
  date: z.string(),                   // "YYYY-MM-DD"
  start: z.string(),
  end: z.string(),
  reason: z.string(),
  resultingControlScore: z.number(),
});

export type Task = z.infer<typeof TaskSchema>;
export type ScheduleItem = z.infer<typeof ScheduleItemSchema>;
export type PlanVariant = z.infer<typeof PlanVariantSchema>;
export type PlanResult = z.infer<typeof PlanResultSchema>;
export type SlotSuggestion = z.infer<typeof SlotSuggestionSchema>;
