import { z } from "zod";

export const PrioritySchema = z.enum(["high", "normal", "flex"]);

export const TaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  place: z.string(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  durationMin: z.number(),
  fixedTime: z.string().optional(),   // "HH:MM"
  deadline: z.string().optional(),    // "HH:MM"
  priority: PrioritySchema,
});

export const ScheduleItemSchema = z.object({
  taskId: z.string(),
  title: z.string(),
  placeLabel: z.string(),
  start: z.string(),                  // "HH:MM"
  end: z.string(),
  travelFromPrevMin: z.number(),
});

export const RiskPointSchema = z.object({ time: z.string(), reason: z.string() });

export const PlanResultSchema = z.object({
  plans: z.object({ A: z.array(ScheduleItemSchema), B: z.array(ScheduleItemSchema) }),
  riskScore: z.number(),
  riskPoints: z.array(RiskPointSchema),
  controlScore: z.number(),
  freeTimeMin: z.number(),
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
export type PlanResult = z.infer<typeof PlanResultSchema>;
export type SlotSuggestion = z.infer<typeof SlotSuggestionSchema>;
