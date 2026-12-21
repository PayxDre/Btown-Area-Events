"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { townOf } from "@/lib/constants";
import { fmtWhen } from "@/lib/time";
import { coordKey, driveFor, type DriveMap, type EventView } from "@/lib/types";

/** Centered on the Route 100 / 73 / 422 corridor. */
export default function MapView({ events, drive, onOpen }: { events: EventView[]; drive: DriveMap; onOpen: (e: EventView) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null); const layer = useRef<L.LayerGroup | null>(null);
  useEffect(() => {
    const m = L.map(el.current!, { center: [40.292, -75.632], zoom: 12, scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m);
    layer.current = L.layerGroup().addTo(m); map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize()); ro.observe(el.current!);
    return () => { ro.disconnect(); m.remove(); };
  }, []);
  useEffect(() => {
    const g = layer.current; if (!g) return;
    g.clearLayers();
    const spots = new Map<string, EventView[]>();
    for (const e of events) if (e.lat != null && e.lng != null) { const k = coordKey(e.lat, e.lng); spots.set(k, [...(spots.get(k) ?? []), e]); }
    for (const list of spots.values()) {
      const [first] = list; const d = driveFor(first, drive);
      const size = list.length > 1 ? 34 : 28;
      const icon = L.divIcon({ className: "", iconSize: [size, size], iconAnchor: [size / 2, size + 5], popupAnchor: [0, -size], html: `<div class="pin" style="width:${size}px;height:${size}px;background:${townOf(first.town).color}"><span>${list.length > 1 ? list.length : ""}</span></div>` });
      // Built from DOM nodes, not HTML strings: titles come from outside.
      const box = document.createElement("div");
      const add = (tag: string, text: string, css = "") => { const n = document.createElement(tag); n.textContent = text; n.style.cssText = css; box.append(n); return n; };
      add("strong", first.venueName);
      if (d) add("div", `${d.minutes} min · ${d.miles} mi`);
      for (const e of list.slice(0, 5)) { const b = add("button", e.title, "display:block;text-align:left;margin-top:8px;font-weight:600;color:#1d5a48;text-decoration:underline"); b.onclick = () => onOpen(e); add("div", e.isStanding ? e.hoursNote ?? "" : fmtWhen(e)); }
      L.marker([first.lat!, first.lng!], { icon, title: first.venueName, alt: first.venueName, keyboard: true }).bindPopup(box, { maxWidth: 260 }).addTo(g);
    }
  }, [events, drive, onOpen]);
  return <div ref={el} className="size-full" role="region" aria-label="Map of events" />;
}
