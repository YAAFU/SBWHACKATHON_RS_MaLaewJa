"use client";
import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { ScheduleItem } from "@/lib/types";
import { resolvePlace, BKK_CENTER } from "@/lib/places";

const STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json"; // no-key monochrome

type Stop = { label: string; lat: number; lng: number; travelFromPrevMin: number; start: string; end: string };
type Leg = { durationMin: number; distanceKm: number };

export function FlowMap({ items, coords }: { items: ScheduleItem[]; coords?: Record<string, { lat: number; lng: number }> }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [failed, setFailed] = useState(false);
  const [focus, setFocus] = useState(-1); // -1 = overview, else stop index
  const [legs, setLegs] = useState<Leg[]>([]);

  const stops: Stop[] = items
    .map((it) => {
      const p = coords?.[it.taskId] ?? resolvePlace(it.placeLabel);
      return p ? { label: it.placeLabel, lat: p.lat, lng: p.lng, travelFromPrevMin: it.travelFromPrevMin, start: it.start, end: it.end } : null;
    })
    .filter((s): s is Stop => s !== null);

  useEffect(() => {
    if (!ref.current || failed || stops.length === 0) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({ container: ref.current, style: STYLE, center: [BKK_CENTER.lng, BKK_CENTER.lat], zoom: 11, attributionControl: false });
      mapRef.current = map;
      map.on("error", () => setFailed(true));
      map.on("load", async () => {
        // numbered pins
        stops.forEach((s, i) => {
          const el = document.createElement("div");
          el.textContent = String(i + 1);
          el.style.cssText = "width:30px;height:30px;border-radius:50%;background:#111;color:#d6ff3f;display:flex;align-items:center;justify-content:center;font-weight:700;font-family:'Space Grotesk';box-shadow:0 1px 6px rgba(0,0,0,.3)";
          new maplibregl.Marker({ element: el }).setLngLat([s.lng, s.lat]).addTo(map);
        });

        // real road route via OSRM (fallback to straight line inside the API)
        let geometry: [number, number][] = stops.map((s) => [s.lng, s.lat]);
        try {
          const r = await fetch("/api/route", {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ mode: "route", coords: stops.map((s) => ({ lat: s.lat, lng: s.lng })) }),
          });
          const data = await r.json();
          if (Array.isArray(data?.geometry) && data.geometry.length) geometry = data.geometry;
          if (Array.isArray(data?.legs)) setLegs(data.legs);
        } catch { /* keep straight line */ }

        if (!map.getSource("route")) {
          map.addSource("route", { type: "geojson", data: { type: "Feature", geometry: { type: "LineString", coordinates: geometry }, properties: {} } });
          map.addLayer({ id: "route", type: "line", source: "route", paint: { "line-color": "#111", "line-width": 4, "line-opacity": 0.85 } });
        }

        const b = geometry.reduce((bb, c) => bb.extend(c as [number, number]), new maplibregl.LngLatBounds(geometry[0] as [number, number], geometry[0] as [number, number]));
        map.fitBounds(b, { padding: 45 });
      });
    } catch { setFailed(true); }
    return () => { try { map?.remove(); } catch {} mapRef.current = null; };
  }, [failed, JSON.stringify(stops.map((s) => [s.lat, s.lng]))]);

  // step-through: fly to the focused stop
  useEffect(() => {
    const map = mapRef.current;
    if (!map || focus < 0 || !stops[focus]) return;
    map.flyTo({ center: [stops[focus].lng, stops[focus].lat], zoom: 15, duration: 700 });
  }, [focus]);

  function next() {
    setFocus((f) => (f + 1 >= stops.length ? -1 : f + 1)); // loop: ...last → overview → first
  }
  function overview() {
    setFocus(-1);
    const map = mapRef.current;
    if (map && stops.length) {
      const b = stops.reduce((bb, s) => bb.extend([s.lng, s.lat]), new maplibregl.LngLatBounds([stops[0].lng, stops[0].lat], [stops[0].lng, stops[0].lat]));
      map.fitBounds(b, { padding: 45, duration: 700 });
    }
  }

  if (failed) return <FallbackMap labels={stops.map((s) => s.label)} />;
  const cur = focus >= 0 ? stops[focus] : null;

  return (
    <div className="flex flex-col gap-2">
      <div ref={ref} className="h-[300px] w-full overflow-hidden rounded-2xl border-[1.5px] border-[var(--flow-ink)]" />

      {/* step-through controls */}
      <div className="flex items-center gap-2">
        <button onClick={overview} className={`flow-press rounded-full border-[1.5px] border-[var(--flow-ink)] px-3 py-1.5 text-xs font-semibold ${focus < 0 ? "bg-[var(--flow-ink)] text-[var(--flow-lime)]" : ""}`}>ภาพรวม</button>
        <button onClick={next} className="flow-press flex-1 rounded-full bg-[var(--flow-ink)] py-1.5 text-center text-xs font-semibold text-white">
          {focus < 0 ? "เริ่มดูทีละจุด" : focus + 1 >= stops.length ? "กลับภาพรวม" : "จุดถัดไป"} <span className="font-grotesk text-[var(--flow-lime)]">→</span>
        </button>
      </div>

      {/* current stop detail */}
      {cur ? (
        <div className="rounded-xl border-[1.5px] border-[var(--flow-ink)] p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">จุดที่ <span className="font-grotesk">{focus + 1}</span> · {cur.label}</span>
            <span className="font-grotesk text-xs text-neutral-500">{cur.start}–{cur.end}</span>
          </div>
          {focus > 0 && (
            <div className="mt-1 text-xs text-neutral-600">
              เดินทางจากจุดก่อนหน้า ~<span className="font-grotesk">{cur.travelFromPrevMin}</span> นาที
              {legs[focus - 1]?.distanceKm ? <> · <span className="font-grotesk">{legs[focus - 1].distanceKm}</span> กม.</> : null}
            </div>
          )}
        </div>
      ) : (
        <div className="text-xs text-neutral-500">
          เส้นทางถนนจริง <span className="font-grotesk">{stops.length}</span> จุด · กด “เริ่มดูทีละจุด” เพื่อไล่ดูเส้นทาง
        </div>
      )}
    </div>
  );
}

function FallbackMap({ labels }: { labels: string[] }) {
  const pts = [[21, 20], [77, 40], [46, 78], [30, 55]];
  return (
    <div className="relative h-[300px] overflow-hidden rounded-2xl border-[1.5px] border-[var(--flow-ink)] bg-[linear-gradient(#fafafa,#fafafa),repeating-linear-gradient(0deg,#f0f0f0_0_1px,transparent_1px_26px),repeating-linear-gradient(90deg,#f0f0f0_0_1px,transparent_1px_26px)]">
      {labels.map((l, i) => (
        <div key={i} className="font-grotesk absolute flex h-[30px] w-[30px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--flow-ink)] text-[13px] font-bold text-[var(--flow-lime)]"
          style={{ left: `${pts[i % 4][0]}%`, top: `${pts[i % 4][1]}%` }}>{i + 1}</div>
      ))}
    </div>
  );
}
