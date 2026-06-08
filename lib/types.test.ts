import { describe, it, expect } from "vitest";
import { PlanResultSchema, TaskSchema } from "./types";

describe("schemas", () => {
  it("accepts a valid task", () => {
    const t = { id: "1", title: "ออฟฟิศ", place: "สยาม", durationMin: 150, priority: "high" };
    expect(TaskSchema.parse(t).title).toBe("ออฟฟิศ");
  });
  it("rejects a plan result missing controlScore", () => {
    expect(() => PlanResultSchema.parse({ plans: { A: [], B: [] }, riskScore: 1, riskPoints: [], summary: "x", tip: "y", freeTimeMin: 0 })).toThrow();
  });
});
