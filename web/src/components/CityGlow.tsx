// Bangkok at night, drawn from real listings: every dot is a listing, its colour and glow its
// asking price; the strokes are the BTS/MRT lines. Decorative by default (aria-hidden); the
// Market explorer passes a filter, a highlighted district and a hover callback.
import { useEffect, useRef, type MouseEvent } from "react";
import { TIERS, tierOf, type CityData, type CityPoint } from "../cityData";

// The listing core, used by the landing page and login backdrop.
const CORE_BOUNDS = { latMin: 13.655, latMax: 13.905, lonMin: 100.445, lonMax: 100.745 };
// All 50 districts (from the boundary file), with a small margin, used when borders are shown.
const CITY_BOUNDS = { latMin: 13.485, latMax: 13.963, lonMin: 100.318, lonMax: 100.948 };
const KM_PER_DEG_LAT = 110.6;
const KM_PER_DEG_LON = 111.3 * Math.cos((13.75 * Math.PI) / 180);
const CELL = 14; // px, hover lookup grid

const LINE_COLORS: Record<string, string> = {
  "BTS Sukhumvit": "#8be04e",
  "BTS Silom": "#2bc48a",
  "BTS Gold": "#ffc23d",
  "MRT Blue": "#4d8dff",
  "MRT Purple": "#a771ff",
  "Airport Rail Link": "#ff5a6e",
};

export type Projector = (lat: number, lon: number) => [number, number];

interface Props {
  data: CityData | null;
  className?: string;
  filter?: (p: CityPoint) => boolean;
  highlightDistrict?: number | null;
  onHover?: (hit: { point: CityPoint; x: number; y: number } | null) => void;
  /** Called after each layout with the lat/lon → pixel projection, for overlays. */
  onProject?: (project: Projector) => void;
  /** Draw district outlines: faint for all, bright for the highlighted one. */
  showBorders?: boolean;
  /** Clicking the map reports the district under the pointer (null outside every district). */
  onPickDistrict?: (district: number | null) => void;
}

// Ray casting on [lat, lon] rings; a point inside an odd number of rings is inside the district.
function inRings(lat: number, lon: number, rings: [number, number][][]) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [yi, xi] = ring[i];
      const [yj, xj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

export default function CityGlow({ data, className, filter, highlightDistrict = null, onHover, onProject, showBorders = false, onPickDistrict }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useRef({ ox: 0, oy: 0, scale: 1 });
  const bounds = showBorders ? CITY_BOUNDS : CORE_BOUNDS;
  const animated = useRef(false);
  const screen = useRef<{ grid: Map<string, number[]>; xy: Float32Array; pts: CityPoint[] }>({
    grid: new Map(), xy: new Float32Array(), pts: [],
  });
  const onProjectRef = useRef(onProject);
  onProjectRef.current = onProject;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const visible = filter ? data.points.filter(filter) : data.points;
    // Cheap tiers first so the expensive ones sit on top, glowing.
    const byTier = TIERS.map(() => [] as CityPoint[]);
    for (const p of visible) byTier[tierOf(p[2])].push(p);

    let frame = 0;
    let start = 0;

    const draw = (progress: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Fit the bounding box without distorting distances.
      const spanX = (bounds.lonMax - bounds.lonMin) * KM_PER_DEG_LON;
      const spanY = (bounds.latMax - bounds.latMin) * KM_PER_DEG_LAT;
      const scale = Math.min(w / spanX, h / spanY);
      const ox = (w - spanX * scale) / 2;
      const oy = (h - spanY * scale) / 2;
      const px: Projector = (lat, lon) => [
        ox + (lon - bounds.lonMin) * KM_PER_DEG_LON * scale,
        oy + (bounds.latMax - lat) * KM_PER_DEG_LAT * scale,
      ];
      const unit = Math.max(0.6, Math.min(1.5, scale / 22));
      view.current = { ox, oy, scale };

      const traceRings = (rings: [number, number][][]) => {
        ctx.beginPath();
        for (const ring of rings) {
          ring.forEach(([lat, lon], i) => {
            const [x, y] = px(lat, lon);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.closePath();
        }
      };

      // Every district outline, faintly, under everything else.
      if (showBorders && data.boundaries) {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = "#a99dc2";
        ctx.lineWidth = 0.8;
        ctx.globalAlpha = (highlightDistrict != null ? 0.12 : 0.22) * Math.min(1, progress * 2);
        data.boundaries.forEach((rings) => { traceRings(rings); ctx.stroke(); });
        ctx.globalAlpha = 1;
      }

      // Transit lines: a soft wide glow, then a crisp core.
      ctx.globalCompositeOperation = "source-over";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const lineAlpha = Math.min(1, progress * 2) * (highlightDistrict != null ? 0.5 : 1);
      for (const { line, segments } of data.lines) {
        const color = LINE_COLORS[line] ?? "#a99dc2";
        for (const [width, alpha] of [[7 * unit, 0.12], [1.6 * unit, 0.85]] as const) {
          ctx.strokeStyle = color;
          ctx.globalAlpha = alpha * lineAlpha;
          ctx.lineWidth = width;
          for (const seg of segments) {
            ctx.beginPath();
            seg.forEach(([lat, lon], i) => {
              const [x, y] = px(lat, lon);
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            });
            ctx.stroke();
          }
        }
      }

      // Listings, additively blended so dense, pricey streets bloom.
      ctx.globalCompositeOperation = "lighter";
      byTier.forEach((pts, tier) => {
        const appear = Math.max(0, Math.min(1, progress * TIERS.length * 0.9 - tier * 0.7));
        if (appear <= 0) return;
        const r = (0.8 + tier * 0.45) * unit;
        ctx.fillStyle = TIERS[tier].color;
        for (const pass of ["halo", "dot"] as const) {
          if (pass === "halo" && tier < 3) continue; // halo only for the luxury tail
          for (const p of pts) {
            const dim = highlightDistrict != null && p[4] !== highlightDistrict;
            const base = pass === "halo" ? 0.06 : tier >= 3 ? 0.9 : 0.42;
            ctx.globalAlpha = base * appear * (dim ? 0.18 : highlightDistrict != null ? 1.4 : 1);
            const [x, y] = px(p[0], p[1]);
            if (pass === "halo") {
              ctx.beginPath();
              ctx.arc(x, y, r * 4, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillRect(x - r / 2, y - r / 2, r, r);
            }
          }
        }
      });
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // The selected district: a soft fill and a glowing neon outline on top of the dots.
      const selected = highlightDistrict != null ? data.boundaries?.[highlightDistrict] : undefined;
      if (showBorders && selected?.length) {
        traceRings(selected);
        ctx.fillStyle = "#f4b54a";
        ctx.globalAlpha = 0.07;
        ctx.fill("evenodd");
        ctx.strokeStyle = "#f4b54a";
        ctx.lineJoin = "round";
        for (const [width, alpha] of [[9, 0.12], [4.5, 0.25], [2, 1]] as const) {
          ctx.lineWidth = width;
          ctx.globalAlpha = alpha;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Screen positions for hover lookup.
      if (onHover) {
        const grid = new Map<string, number[]>();
        const xy = new Float32Array(visible.length * 2);
        visible.forEach((p, i) => {
          const [x, y] = px(p[0], p[1]);
          xy[i * 2] = x;
          xy[i * 2 + 1] = y;
          const k = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
          const bucket = grid.get(k);
          if (bucket) bucket.push(i);
          else grid.set(k, [i]);
        });
        screen.current = { grid, xy, pts: visible };
      }
      onProjectRef.current?.(px);
    };

    const DURATION = 1600;
    let animating = !reduce && !animated.current;
    const tick = (t: number) => {
      start ||= t;
      const p = Math.min(1, (t - start) / DURATION);
      draw(1 - Math.pow(1 - p, 3));
      if (p < 1) frame = requestAnimationFrame(tick);
      else {
        animating = false;
        animated.current = true;
      }
    };
    if (animating) frame = requestAnimationFrame(tick);
    else draw(1);

    // Each animation frame already sizes the canvas; afterwards, redraw on resize.
    const ro = new ResizeObserver(() => {
      if (!animating) draw(1);
    });
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [data, filter, highlightDistrict, onHover, showBorders]);

  const handleClick = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!onPickDistrict || !data?.boundaries) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const { ox, oy, scale } = view.current;
    const lon = bounds.lonMin + (e.clientX - rect.left - ox) / (KM_PER_DEG_LON * scale);
    const lat = bounds.latMax - (e.clientY - rect.top - oy) / (KM_PER_DEG_LAT * scale);
    const hit = data.boundaries.findIndex((rings) => inRings(lat, lon, rings));
    onPickDistrict(hit >= 0 ? hit : null);
  };

  const handleMove = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!onHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const { grid, xy, pts } = screen.current;
    const cx = Math.floor(mx / CELL);
    const cy = Math.floor(my / CELL);
    let best = -1;
    let bestD = 12 * 12;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const i of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
          const d = (xy[i * 2] - mx) ** 2 + (xy[i * 2 + 1] - my) ** 2;
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
      }
    }
    onHover(best >= 0 ? { point: pts[best], x: xy[best * 2], y: xy[best * 2 + 1] } : null);
  };

  return (
    <canvas ref={ref} className={`city-glow ${className ?? ""}`} aria-hidden="true"
            onMouseMove={onHover ? handleMove : undefined}
            onClick={onPickDistrict ? handleClick : undefined}
            onMouseLeave={onHover ? () => onHover(null) : undefined} />
  );
}
