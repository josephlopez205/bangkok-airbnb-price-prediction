// The distribution of asking prices drawn as a city skyline. Both axes are logarithmic so the
// thin luxury tail, a few listings asking ten to a hundred times the median, stays visible.
import { TIERS, tierOf, type CityData } from "../cityData";

const W = 960;
const H = 280;
const BASE = H - 36;
const TOP = 24;
const LOG_MIN = 2; // ฿100
const LOG_MAX = 5; // ฿100,000

const xOf = (price: number) => ((Math.log10(price) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * W;
const thb = (n: number) => `฿${n >= 1000 ? `${Math.round(n / 100) / 10}k`.replace(".0k", "k") : n}`;

export default function PriceSkyline({ data }: { data: CityData }) {
  const { edges, counts } = data.hist;
  const { median_price, p99_price } = data.stats;
  const peak = Math.log1p(Math.max(...counts));

  const marks = [
    { price: median_price, label: `median ${thb(median_price)}`, cls: "mark-median" },
    { price: p99_price, label: `top 1% start at ${thb(p99_price)}`, cls: "mark-tail" },
  ];

  return (
    <svg className="skyline" viewBox={`0 0 ${W} ${H}`} role="img"
         aria-label={`Distribution of nightly asking prices for ${data.stats.listings.toLocaleString()} Bangkok listings. `
           + `Median ${thb(median_price)}; the most expensive 1% ask more than ${thb(p99_price)}.`}>
      <defs>
        <pattern id="windows" width="8" height="10" patternUnits="userSpaceOnUse">
          <rect x="2" y="3" width="3" height="4" fill="#14112f" opacity="0.55" />
        </pattern>
        <linearGradient id="sky-fade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {counts.map((c, i) => {
        if (c === 0) return null;
        const x0 = xOf(edges[i]);
        const x1 = xOf(edges[i + 1]);
        const h = Math.max(3, (Math.log1p(c) / peak) * (BASE - TOP));
        const mid = Math.sqrt(edges[i] * edges[i + 1]);
        const color = TIERS[tierOf(mid)].color;
        return (
          <g key={i} className="tower" style={{ animationDelay: `${i * 22}ms` }}>
            <title>{`${thb(edges[i])}–${thb(edges[i + 1])}: ${c.toLocaleString()} listings`}</title>
            <rect x={x0 + 1} y={BASE - h} width={x1 - x0 - 2} height={h} fill={color} opacity="0.88" />
            <rect x={x0 + 1} y={BASE - h} width={x1 - x0 - 2} height={h} fill="url(#windows)" />
            <rect x={x0 + 1} y={BASE - h} width={x1 - x0 - 2} height={Math.min(h, 24)} fill="url(#sky-fade)" />
          </g>
        );
      })}

      <line x1="0" x2={W} y1={BASE} y2={BASE} className="skyline-ground" />

      {marks.map((m) => {
        const x = xOf(m.price);
        return (
          <g key={m.cls} className={`skyline-mark ${m.cls}`}>
            <line x1={x} x2={x} y1={TOP - 12} y2={BASE} />
            <text x={x + 6} y={TOP - 2}>{m.label}</text>
          </g>
        );
      })}

      {[100, 1000, 10000, 100000].map((v) => (
        <text key={v} className="skyline-axis" x={xOf(v)} y={H - 10}
              textAnchor={v === 100 ? "start" : v === 100000 ? "end" : "middle"}>
          {thb(v)}
        </text>
      ))}
    </svg>
  );
}
