import type { Comparable } from "../api";
import { baht } from "../format";

interface Props {
  suggested: number;
  range: [number, number];
  comparables: Comparable[];
}

// Log scale, so a cheap room and a villa read the same way and one outlier comparable
// can't squash everything else; values beyond the scale are pinned to the edge.
export default function RangeBar({ suggested, range, comparables }: Props) {
  const lo = Math.max(range[0] * 0.6, 50);
  const hi = range[1] * 1.6;
  const pos = (v: number) => {
    const p = (Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo));
    return `${Math.min(Math.max(p, 0), 1) * 100}%`;
  };

  return (
    <div className="rangebar" aria-label={`Likely range ${baht(range[0])} to ${baht(range[1])}`}>
      <div className="rangebar-track">
        <div className="rangebar-band" style={{ left: pos(range[0]), right: `calc(100% - ${pos(range[1])})` }} />
        {comparables.map((c) => (
          <span key={c.id} className="rangebar-comp" style={{ left: pos(c.price) }}
                title={`${c.name || "Comparable"}: ${baht(c.price)}`} />
        ))}
        <span className="rangebar-marker" style={{ left: pos(suggested) }} />
      </div>
      <div className="rangebar-labels">
        <span style={{ left: pos(range[0]) }}>{baht(range[0])}</span>
        <span style={{ left: pos(range[1]) }}>{baht(range[1])}</span>
      </div>
      <div className="rangebar-legend">
        <span><i className="lg-band" /> Likely range (80%)</span>
        <span><i className="lg-marker" /> Suggestion</span>
        {comparables.length > 0 && <span><i className="lg-comp" /> Nearby comparables</span>}
      </div>
    </div>
  );
}
