// A night-market LED board: district medians scrolling past. Content is doubled for a seamless loop.
import type { CityData } from "../cityData";
import { baht } from "../format";

export default function Ticker({ data }: { data: CityData }) {
  const items = data.district_stats.slice(0, 24);
  const row = items.map((d) => (
    <span key={d.name} className="tick">
      <b>{d.name}</b> <span className="tick-price">{baht(d.median)}</span>
      <span className="tick-count">{d.count.toLocaleString()} listings</span>
      <i aria-hidden="true">◆</i>
    </span>
  ));
  return (
    <div className="ticker" aria-label="Median asking price per night in the busiest districts">
      <span className="ticker-label">Market board · median / night</span>
      <div className="ticker-viewport">
        <div className="ticker-track">
          <div className="ticker-row">{row}</div>
          <div className="ticker-row" aria-hidden="true">{row}</div>
        </div>
      </div>
    </div>
  );
}
