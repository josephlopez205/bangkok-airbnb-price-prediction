// The floating market at dusk: sky, lantern moon, a skyline with a temple spire, flowing water, and
// long-tail boats carrying real listings' asking prices across the river. The hero boat's wake is a
// price line. Pointer parallax and a scroll-driven dusk-to-night shift; all motion is CSS, so it stops
// under prefers-reduced-motion.
import { useMemo, useRef, type PointerEvent, type ReactNode } from "react";
import { TIERS, compactBaht, tierOf, type CityData } from "../cityData";
import { useScrollProgress } from "../hooks/useScrollProgress";
import BoatMark from "./BoatMark";

interface Props {
  data: CityData | null;
  variant?: "hero" | "compact";
  children?: ReactNode;
}

interface Voyage { price: number; district: string; room: string; lane: number; duration: number; delay: number; reverse: boolean }

// A tiny seeded random so the stars and boats sit in the same places on every visit.
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const STARS = (() => {
  const r = seeded(7);
  return Array.from({ length: 34 }, () => ({ x: r() * 100, y: r() * 52, s: 1 + r() * 1.8, d: r() * 4 }));
})();

function pickVoyages(data: CityData | null, count: number): Voyage[] {
  if (!data) return [];
  // Spread the boats across the price range: evenly spaced picks from the sorted sample.
  const pool = data.points.filter((p) => p[2] >= 700 && p[2] <= 40000).sort((a, b) => a[2] - b[2]);
  if (!pool.length) return [];
  const r = seeded(11);
  return Array.from({ length: count }, (_, i) => {
    const p = pool[Math.floor(((i + 0.5) / count) * pool.length)];
    const lane = (i * 0.37 + 0.12) % 1; // 0 far … 1 near
    return {
      price: p[2],
      district: data.districts[p[4]],
      room: data.room_types[p[3]] ?? "",
      lane,
      duration: 46 - lane * 20 + r() * 6,
      delay: -r() * 40,
      reverse: i % 2 === 1,
    };
  });
}

function SmallBoat() {
  return (
    <svg viewBox="0 0 64 34" width="64" height="34" aria-hidden="true">
      <path d="M14 18 L15.5 8 M48 16 L47 7" stroke="#f3e9dc" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 9 Q31 1 50 8 Z" fill="#e9774a" />
      <circle cx="31" cy="12" r="2.2" fill="#ffe0a8" className="is-lantern" />
      <path d="M4 20 Q30 28 62 13 L59 21 Q32 33 8 26 Z" fill="#f3e9dc" />
    </svg>
  );
}

export default function RiverScene({ data, variant = "hero", children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  useScrollProgress(root);
  const voyages = useMemo(() => pickVoyages(data, variant === "hero" ? 7 : 3), [data, variant]);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    e.currentTarget.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  };

  return (
    <div ref={root} className={`river river-${variant}`} onPointerMove={onMove}>
      <div className="river-sky" aria-hidden="true">
        <div className="river-night" />
        <div className="river-stars">
          {STARS.map((s, i) => (
            <span key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />
          ))}
        </div>
        <div className="river-moon" />
        <div className="river-lanterns">
          {Array.from({ length: variant === "hero" ? 9 : 4 }, (_, i) => (
            <span key={i} style={{ left: `${8 + ((i * 37) % 86)}%`, animationDelay: `${-i * 2.3}s`, animationDuration: `${16 + (i % 4) * 3}s` }} />
          ))}
        </div>
        <svg className="river-skyline" viewBox="0 0 1200 120" preserveAspectRatio="none">
          <path d="M0 120 V92 H40 V74 H70 V96 H110 V60 H128 V48 H146 V60 H160 V88 H200 V70 H240 V100 H300 V82 H330 V64 H352 V90 H400 V76
                   L420 76 L432 40 L440 18 L446 4 L452 18 L460 40 L472 76 H500 V94 H540 V58 H566 V44 H586 V58 H600 V86 H660 V72 H700 V96
                   H760 V66 H780 V36 H800 V66 H820 V90 H880 V80 H920 V54 H950 V80 H1000 V94 H1040 V70 H1080 V88 H1140 V78 H1200 V120 Z" />
        </svg>
      </div>

      <div className="river-water" aria-hidden="true">
        <div className="river-reflection" aria-hidden="true" />
        <div className="river-wave w1" aria-hidden="true"><svg viewBox="0 0 400 20" preserveAspectRatio="none"><path d="M0 10 Q25 0 50 10 T100 10 T150 10 T200 10 T250 10 T300 10 T350 10 T400 10 V20 H0Z" /></svg></div>

        <div className="river-boats">
          {voyages.map((v, i) => {
            const tier = TIERS[tierOf(v.price)];
            return (
              <div key={i} className={`voyage ${v.reverse ? "is-reverse" : ""}`}
                   style={{ top: `${8 + v.lane * 58}%`, ["--x" as string]: `${4 + (i * 78) / Math.max(1, voyages.length - 1)}%`, zIndex: Math.round(v.lane * 10) + 1,
                            ["--scale" as string]: (0.6 + v.lane * 0.6).toFixed(2),
                            animationDuration: `${v.duration}s`, animationDelay: `${v.delay}s` }}>
                <div className="voyage-boat">
                  <span className="voyage-tag" style={{ ["--tier" as string]: tier.color }}>
                    <i aria-hidden="true" />
                    <b>{compactBaht(v.price)}</b>
                    <span>{v.district}</span>
                  </span>
                  <div className="voyage-hull"><SmallBoat /></div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="river-wave w2" aria-hidden="true"><svg viewBox="0 0 400 20" preserveAspectRatio="none"><path d="M0 10 Q25 2 50 10 T100 10 T150 10 T200 10 T250 10 T300 10 T350 10 T400 10 V20 H0Z" /></svg></div>

        {variant === "hero" && (
          <div className="river-hero-boat" aria-hidden="true">
            <svg className="river-wake" viewBox="0 0 600 120" preserveAspectRatio="none">
              <defs>
                <linearGradient id="river-wake-grad" x1="0" x2="1">
                  <stop offset="0" stopColor="#35c2b9" stopOpacity="0" />
                  <stop offset="0.55" stopColor="#35c2b9" />
                  <stop offset="1" stopColor="#f4b54a" />
                </linearGradient>
              </defs>
              <path d="M0 104 L60 98 L110 104 L170 86 L220 92 L280 70 L330 78 L390 54 L440 62 L500 36 L560 30"
                    fill="none" stroke="url(#river-wake-grad)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <BoatMark size={84} />
          </div>
        )}

        <div className="river-wave w3" aria-hidden="true"><svg viewBox="0 0 400 20" preserveAspectRatio="none"><path d="M0 10 Q25 4 50 10 T100 10 T150 10 T200 10 T250 10 T300 10 T350 10 T400 10 V20 H0Z" /></svg></div>
      </div>

      {children && <div className="river-content">{children}</div>}
    </div>
  );
}
