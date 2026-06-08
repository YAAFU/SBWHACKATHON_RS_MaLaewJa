import type { ScheduleItem } from "./types";

const toMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const WAKE_START = 8 * 60, WAKE_END = 24 * 60; // 960 min window

export function busyMin(items: ScheduleItem[]): number {
  return items.reduce((s, it) => {
    let dur = toMin(it.end) - toMin(it.start);
    if (dur < 0) dur += 24 * 60; // crosses midnight
    return s + dur + it.travelFromPrevMin;
  }, 0);
}
export function freeTimeMin(items: ScheduleItem[]): number {
  return Math.max(0, (WAKE_END - WAKE_START) - busyMin(items));
}
export function dayLoadHeat(items: ScheduleItem[]): number {
  return Math.min(1, busyMin(items) / (WAKE_END - WAKE_START));
}
