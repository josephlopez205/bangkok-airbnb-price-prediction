// "Guessing vs Talat": drag the divider to compare how far each approach typically misses.
// Figures from reports/model_card.md (median absolute % error on the held-out test set).
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

const SIDES = [
  { key: "guess", title: "The district median", sub: "What most people do: look up what the neighbourhood asks.", miss: 37, tone: "pink" },
  { key: "desk", title: "Talat", sub: "Prices the property itself: size, amenities, location, description.", miss: 23, tone: "teal" },
] as const;

function Panel({ side }: { side: (typeof SIDES)[number] }) {
  // A ฿2,000 listing: the typical miss drawn as a band around the true price.
  const lo = 2000 * (1 - side.miss / 100);
  const hi = 2000 * (1 + side.miss / 100);
  const pos = (v: number) => `${((v - 800) / (3200 - 800)) * 100}%`;
  return (
    <div className={`ba-panel ba-${side.key}`}>
      <span className="ba-title">{side.title}</span>
      <span className="ba-sub">{side.sub}</span>
      <strong className={`ba-miss c-${side.tone}`}>±{side.miss}%</strong>
      <span className="ba-sub">typical miss on listings it had never seen</span>
      <div className="ba-scale" aria-hidden="true">
        <span className={`ba-band ba-band-${side.tone}`} style={{ left: pos(lo), right: `calc(100% - ${pos(hi)})` }} />
        <span className="ba-true" style={{ left: pos(2000) }} />
        <span className="ba-tick" style={{ left: pos(lo) }}>฿{Math.round(lo).toLocaleString()}</span>
        <span className="ba-tick" style={{ left: pos(hi) }}>฿{Math.round(hi).toLocaleString()}</span>
      </div>
      <span className="ba-foot">For a listing that should ask ฿2,000</span>
    </div>
  );
}

export default function BeforeAfter() {
  const [split, setSplit] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const moveTo = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setSplit(Math.min(92, Math.max(8, ((clientX - r.left) / r.width) * 100)));
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    moveTo(e.clientX);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") setSplit((s) => Math.max(8, s - 5));
    if (e.key === "ArrowRight") setSplit((s) => Math.min(92, s + 5));
  };

  return (
    <div className="ba" ref={box} onPointerDown={onDown}
         onPointerMove={(e) => dragging.current && moveTo(e.clientX)}
         onPointerUp={() => { dragging.current = false; }}>
      <div className="ba-layer"><Panel side={SIDES[1]} /></div>
      <div className="ba-layer ba-clip" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}><Panel side={SIDES[0]} /></div>
      <div className="ba-handle" style={{ left: `${split}%` }} role="slider" tabIndex={0} aria-label="Compare the two approaches"
           aria-valuemin={8} aria-valuemax={92} aria-valuenow={Math.round(split)} onKeyDown={onKey}>
        <span>⟷</span>
      </div>
    </div>
  );
}
