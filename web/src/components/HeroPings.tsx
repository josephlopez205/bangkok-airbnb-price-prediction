// Every so often a high-end listing on the hero map "pings": a neon ring and a price tag that
// drifts up and fades. Real listings from the sample; an overlay, so the canvas never redraws.
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { TIERS, compactBaht, tierOf, type CityData } from "../cityData";
import type { Projector } from "./CityGlow";

interface Ping { id: number; x: number; y: number; price: number; district: string }

export default function HeroPings({ data, projector }: { data: CityData | null; projector: MutableRefObject<Projector | null> }) {
  const [pings, setPings] = useState<Ping[]>([]);
  const nextId = useRef(1);
  const pool = useMemo(() => (data ? data.points.filter((p) => p[2] >= 2500 && p[2] <= 60000) : []), [data]);

  useEffect(() => {
    if (!data || !pool.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      const project = projector.current;
      if (!project || document.hidden) return;
      const p = pool[Math.floor(Math.random() * pool.length)];
      const [x, y] = project(p[0], p[1]);
      const id = nextId.current++;
      setPings((list) => [...list.slice(-3), { id, x, y, price: p[2], district: data.districts[p[4]] }]);
      window.setTimeout(() => setPings((list) => list.filter((q) => q.id !== id)), 2800);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [data, pool, projector]);

  return (
    <div className="pings" aria-hidden="true">
      {pings.map((p) => (
        <div key={p.id} className="ping" style={{ left: p.x, top: p.y, ["--ping" as string]: TIERS[tierOf(p.price)].color }}>
          <span className="ping-ring" />
          <span className="ping-tag"><b>{compactBaht(p.price)}</b> {p.district}</span>
        </div>
      ))}
    </div>
  );
}
