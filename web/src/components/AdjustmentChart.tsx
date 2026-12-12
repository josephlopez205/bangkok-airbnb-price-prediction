// Pilot log charts, built from the recorded decisions: adjustments over time and their spread.
import type { Decision } from "../api";
import { shortDate, signedPct } from "../format";

const W = 640;
const H = 220;
const PAD = { l: 44, r: 12, t: 12, b: 26 };

export function AdjustmentTimeline({ decisions, threshold }: { decisions: Decision[]; threshold: number }) {
  const rows = [...decisions].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const lim = Math.max(threshold * 1.5, ...rows.map((d) => Math.abs(d.adjustment_pct))) * 1.1;
  const x = (i: number) => PAD.l + (rows.length < 2 ? (W - PAD.l - PAD.r) / 2 : (i / (rows.length - 1)) * (W - PAD.l - PAD.r));
  const y = (v: number) => PAD.t + ((lim - v) / (2 * lim)) * (H - PAD.t - PAD.b);

  // Rolling mean of the absolute adjustment over the last 5 decisions.
  const trend = rows.map((_, i) => {
    const win = rows.slice(Math.max(0, i - 4), i + 1);
    return win.reduce((s, d) => s + Math.abs(d.adjustment_pct), 0) / win.length;
  });

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img"
         aria-label={`Adjustment versus suggestion for ${rows.length} decisions, oldest to newest`}>
      <rect className="band-warn" x={PAD.l} y={y(lim)} width={W - PAD.l - PAD.r} height={y(threshold) - y(lim)} />
      <rect className="band-warn" x={PAD.l} y={y(-threshold)} width={W - PAD.l - PAD.r} height={y(-lim) - y(-threshold)} />
      {[threshold, -threshold].map((v) => (
        <g key={v}>
          <line className="grid-line" x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} />
          <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end">{signedPct(v)}</text>
        </g>
      ))}
      <line className="zero" x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} />
      <text x={PAD.l - 6} y={y(0) + 4} textAnchor="end">0%</text>
      {rows.length > 1 && (
        <polyline className="trend" points={trend.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
      )}
      {rows.map((d, i) => {
        const big = Math.abs(d.adjustment_pct) > threshold;
        return (
          <circle key={`${d.timestamp}-${i}`} cx={x(i)} cy={y(d.adjustment_pct)} r={big ? 5 : 4}
                  fill={big ? "#e9774a" : "#f4b54a"} opacity="0.9">
            <title>{`${shortDate(d.timestamp)}: ${signedPct(d.adjustment_pct)}`}</title>
          </circle>
        );
      })}
      {rows.length > 0 && (
        <>
          <text x={PAD.l} y={H - 6}>{shortDate(rows[0].timestamp)}</text>
          <text x={W - PAD.r} y={H - 6} textAnchor="end">{shortDate(rows[rows.length - 1].timestamp)}</text>
        </>
      )}
    </svg>
  );
}

export function AdjustmentHistogram({ decisions, threshold }: { decisions: Decision[]; threshold: number }) {
  const edges = [-Infinity, -0.3, -0.2, -0.1, -0.005, 0.005, 0.1, 0.2, 0.3, Infinity];
  const labels = ["<−30", "−30", "−20", "−10", "0", "+10", "+20", "+30", ">+30"];
  const counts = labels.map((_, i) => decisions.filter((d) => d.adjustment_pct >= edges[i] && d.adjustment_pct < edges[i + 1]).length);
  const max = Math.max(1, ...counts);
  const w = 360;
  const h = 220;
  const bw = (w - 20) / counts.length;
  return (
    <svg className="chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="How far analysts moved the price, in percent">
      {counts.map((c, i) => {
        const bh = (c / max) * (h - 50);
        const mid = (Math.max(edges[i], -1) + Math.min(edges[i + 1], 1)) / 2;
        return (
          <g key={labels[i]}>
            <rect className={`hist-bar ${Math.abs(mid) > threshold ? "big" : ""}`} x={10 + i * bw + 3} y={h - 26 - bh}
                  width={bw - 6} height={bh} rx="3" />
            {c > 0 && <text x={10 + i * bw + bw / 2} y={h - 32 - bh} textAnchor="middle">{c}</text>}
            <text x={10 + i * bw + bw / 2} y={h - 8} textAnchor="middle">{labels[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}
