"use client";
import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { ScheduleItem } from "@/lib/types";
import { resolvePlace, BKK_CENTER } from "@/lib/places";

const STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json"; // no-key monochrome

export function FlowMap({ items, coords }: { items: ScheduleItem[]; coords?: Record<string, { lat: number; lng: number }> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  // prefer the task's real marked coordinates; fall back to preset place lookup
  const stops = items
    .map(it => ({ label: it.placeLabel, p: coords?.[it.taskId] ?? resolvePlace(it.placeLabel) }))
    .filter((s): s is { label: string; p: { lat: number; lng: number } } => !!s.p);

  useEffect(() => {
    if (!ref.current || failed) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({ container: ref.current, style: STYLE, center: [BKK_CENTER.lng, BKK_CENTER.lat], zoom: 11, attributionControl: false });
      map.on("error", () => setFailed(true));
      map.on("load", () => {
        const coords = stops.map(s => [s.p!.lng, s.p!.lat]);
        if (coords.length > 1) {
          map.addSource("route", { type: "geojson", data: { type: "Feature", geometry: { type: "LineString", coordinates: coords }, properties: {} } });
          map.addLayer({ id: "route", type: "line", source: "route", paint: { "line-color": "#111", "line-width": 3, "line-dasharray": [2,2] } });
        }
        stops.forEach((s, i) => {
          const el = document.createElement("div");
          el.textContent = String(i+1);
          el.style.cssText = "width:30px;height:30px;border-radius:50%;background:#111;color:#d6ff3f;display:flex;align-items:center;justify-content:center;font-weight:700;font-family:'Space Grotesk'";
          new maplibregl.Marker({ element: el }).setLngLat([s.p!.lng, s.p!.lat]).addTo(map);
        });
        if (coords.length) { const b = coords.reduce((bb,c)=>bb.extend(c as [number,number]), new maplibregl.LngLatBounds(coords[0] as [number,number], coords[0] as [number,number])); map.fitBounds(b, { padding: 50 }); }
      });
    } catch { setFailed(true); }
    return () => { try { map?.remove(); } catch {} };
  }, [failed, items, coords]);

  if (failed) return <FallbackMap labels={stops.map(s=>s.label)} />;
  return <div ref={ref} className="h-[260px] w-full overflow-hidden rounded-2xl border-[1.5px] border-[var(--flow-ink)]" />;
}

function FallbackMap({ labels }: { labels: string[] }) {
  const pts = [[21,20],[77,40],[46,78],[30,55]];
  return (
    <div className="relative h-[260px] overflow-hidden rounded-2xl border-[1.5px] border-[var(--flow-ink)] bg-[linear-gradient(#fafafa,#fafafa),repeating-linear-gradient(0deg,#f0f0f0_0_1px,transparent_1px_26px),repeating-linear-gradient(90deg,#f0f0f0_0_1px,transparent_1px_26px)]">
      {labels.map((l,i)=>(
        <div key={i} className="font-grotesk absolute flex h-[30px] w-[30px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--flow-ink)] text-[13px] font-bold text-[var(--flow-lime)]"
          style={{ left: `${pts[i%4][0]}%`, top: `${pts[i%4][1]}%` }}>{i+1}</div>
      ))}
    </div>
  );
}
