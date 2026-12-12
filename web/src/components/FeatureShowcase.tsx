// Tabs that walk through Talat's features, each with an animated mock of the real screen.
// Auto-advances every few seconds; pauses on hover/focus and under reduced motion.
import { useEffect, useState } from "react";

const FEATURES = [
  {
    id: "levers", tab: "Price levers", title: "See what moves the price.",
    text: "One more bedroom? A pool? Monthly stays only? Talat re-prices the listing with each change, so you know which upgrade is worth it before you publish.",
  },
  {
    id: "market", tab: "Market explorer", title: "Read the whole city at a glance.",
    text: "Every listing as a point of light. Filter by room type and price band, hover a dot, and light up a district to see its median and spread.",
  },
  {
    id: "history", tab: "History & drafts", title: "Pick up where you left off.",
    text: "Half-finished listings are saved as drafts, and every listing you price is one click from being reopened and re-priced.",
  },
  {
    id: "log", tab: "Pilot log", title: "Watch the model earn trust.",
    text: "Every published price is logged against the suggestion. Charts show how often, and how far, analysts override it.",
  },
] as const;

function Mock({ id }: { id: (typeof FEATURES)[number]["id"] }) {
  if (id === "levers") {
    const rows = [["One more bedroom", 62], ["Add pool", 28], ["One more guest", 14], ["Monthly stays only", -38], ["Shared bathroom", -46]] as const;
    return (
      <div className="mock mock-levers">
        <div className="mock-price">฿1,850<small>/night</small></div>
        {rows.map(([label, v], i) => (
          <div key={label} className="mock-lever" style={{ animationDelay: `${i * 90}ms` }}>
            <span>{label}</span>
            <span className="mock-track"><span className={v > 0 ? "up" : "down"} style={{ width: `${Math.abs(v) * 0.8}%`, animationDelay: `${200 + i * 90}ms` }} /></span>
          </div>
        ))}
      </div>
    );
  }
  if (id === "market") {
    const dots = Array.from({ length: 60 }, (_, i) => {
      const a = i * 2.39996;
      const r = Math.sqrt(i / 60) * 42;
      return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) * 0.8, t: i % 7 === 0 ? 3 : i % 3 };
    });
    const colors = ["#35c2b9", "#f4b54a", "#e2557a", "#e9774a"];
    return (
      <div className="mock mock-market">
        {dots.map((d, i) => (
          <span key={i} className="mock-dot" style={{ left: `${d.x}%`, top: `${d.y}%`, background: colors[d.t], color: colors[d.t], animationDelay: `${(i % 12) * 120}ms` }} />
        ))}
        <div className="mock-card">฿4,200<small>Entire place · Watthana</small></div>
      </div>
    );
  }
  if (id === "history") {
    return (
      <div className="mock mock-history">
        {[["Khlong Toei", "฿1,850"], ["Ratchathewi", "฿2,400"], ["Bang Rak", "฿3,100"]].map(([d, p], i) => (
          <div key={d} className="mock-hcard" style={{ animationDelay: `${i * 140}ms` }}>
            <b>{p}</b><span>{d}</span><i />
          </div>
        ))}
      </div>
    );
  }
  const pts = [4, -2, 12, -8, 3, 0, 18, -5, 2, 6, -1, 9];
  return (
    <div className="mock mock-log">
      <svg viewBox="0 0 240 120" aria-hidden="true">
        <rect x="0" y="0" width="240" height="30" fill="rgb(244 181 74 / 0.08)" />
        <rect x="0" y="90" width="240" height="30" fill="rgb(244 181 74 / 0.08)" />
        <line x1="0" x2="240" y1="60" y2="60" stroke="#51478f" />
        <polyline className="mock-line" points={pts.map((v, i) => `${10 + i * 20},${60 - v * 2.4}`).join(" ")} />
        {pts.map((v, i) => <circle key={i} className="mock-pt" cx={10 + i * 20} cy={60 - v * 2.4} r="3.5" style={{ animationDelay: `${i * 70}ms` }}
                                   fill={Math.abs(v) > 10 ? "#e9774a" : "#f4b54a"} />)}
      </svg>
    </div>
  );
}

export default function FeatureShowcase() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => setActive((a) => (a + 1) % FEATURES.length), 5200);
    return () => window.clearTimeout(t);
  }, [active, paused]);

  const f = FEATURES[active];
  return (
    <div className="showcase" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
         onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="showcase-tabs" role="tablist" aria-label="Features">
        {FEATURES.map((x, i) => (
          <button key={x.id} type="button" role="tab" id={`tab-${x.id}`} aria-selected={i === active} aria-controls="showcase-panel"
                  className={i === active ? "on" : ""} onClick={() => setActive(i)}>
            <span>{x.tab}</span>
            {i === active && !paused && <i className="showcase-progress" />}
          </button>
        ))}
      </div>
      <div className="showcase-panel" id="showcase-panel" role="tabpanel" aria-labelledby={`tab-${f.id}`} key={f.id}>
        <div className="showcase-copy">
          <h3>{f.title}</h3>
          <p>{f.text}</p>
        </div>
        <Mock id={f.id} />
      </div>
    </div>
  );
}
