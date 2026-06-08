import { describe, it, expect } from "vitest";
import { dayLoadHeat, freeTimeMin } from "./score";
import type { ScheduleItem } from "./types";

const day: ScheduleItem[] = [
  { taskId: "a", title: "x", placeLabel: "สยาม", start: "12:00", end: "14:30", travelFromPrevMin: 0 },
  { taskId: "b", title: "y", placeLabel: "บ้าน", start: "19:00", end: "20:00", travelFromPrevMin: 35 },
];

describe("score", () => {
  it("computes busy+travel free time within waking window", () => {
    // window 08:00-24:00 = 960min; busy 150+60=210; travel 35 → free = 960-245 = 715
    expect(freeTimeMin(day)).toBe(715);
  });
  it("heat is 0..1 proportional to busy load", () => {
    const h = dayLoadHeat(day);
    expect(h).toBeGreaterThan(0);
    expect(h).toBeLessThanOrEqual(1);
  });
});
