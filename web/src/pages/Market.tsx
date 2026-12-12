import { useCallback, useMemo, useState } from "react";
import CityGlow from "../components/CityGlow";
import { ShowMore } from "../components/Disclosure";
import { TIERS, quantile, tierOf, useCityData, type CityPoint } from "../cityData";
import { baht } from "../format";
import { roomLabel } from "../history";
import { useCountUp } from "../hooks/useCountUp";

type SortKey = "name" | "median" | "count";

function Stat({ label, value, format = (v: number) => baht(Math.round(v)), tone }: {
  label: string; value: number | null; format?: (v: number) => string; tone?: string;
}) {
  const shown = useCountUp(value ?? 0, { duration: 600 });
  return <div className="stat"><span>{label}</span><strong className={tone}>{value == null ? "–" : format(shown)}</strong></div>;
}

export default function Market() {
  const data = useCityData();
  const [rooms, setRooms] = useState<Set<number>>(new Set());
  const [tiers, setTiers] = useState<Set<number>>(new Set());
  const [district, setDistrict] = useState<number | null>(null);
  const [hover, setHover] = useState<{ point: CityPoint; x: number; y: number } | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "median", desc: true });
  const [allRows, setAllRows] = useState(false);

  const toggle = (set: Set<number>, v: number) => {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    return next;
  };

  const filter = useMemo(() => {
    if (!rooms.size && !tiers.size) return undefined;
    return (p: CityPoint) => (!rooms.size || rooms.has(p[3])) && (!tiers.size || tiers.has(tierOf(p[2])));
  }, [rooms, tiers]);

  const selected = useMemo(() => {
    if (!data) return [];
    return data.points.filter((p) => (!filter || filter(p)) && (district == null || p[4] === district));
  }, [data, filter, district]);
  const prices = useMemo(() => selected.map((p) => p[2]).sort((a, b) => a - b), [selected]);

  // District board: medians from the sample, honouring the room-type filter.
  const board = useMemo(() => {
    if (!data) return [];
    const groups = new Map<number, number[]>();
    for (const p of data.points) {
      if (filter && !filter(p)) continue;
      const g = groups.get(p[4]);
      if (g) g.push(p[2]);
      else groups.set(p[4], [p[2]]);
    }
    const rows = [...groups.entries()].filter(([, v]) => v.length >= 15).map(([idx, v]) => {
      v.sort((a, b) => a - b);
      return { idx, name: data.districts[idx], count: v.length, median: quantile(v, 0.5)! };
    });
    const dir = sort.desc ? -1 : 1;
    rows.sort((a, b) => (sort.key === "name" ? a.name.localeCompare(b.name) : a[sort.key] - b[sort.key]) * dir);
    return rows;
  }, [data, filter, sort]);
  const maxMedian = Math.max(1, ...board.map((r) => r.median));

  const onHover = useCallback((h: { point: CityPoint; x: number; y: number } | null) => setHover(h), []);
  const sortBy = (key: SortKey) => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "name" }));
  const sortMark = (key: SortKey) => (sort.key === key ? (sort.desc ? " ↓" : " ↑") : "");

  if (!data) return <div className="loading">Loading the market…</div>;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="page-kicker">Market explorer</span>
          <h1>Bangkok, by asking price</h1>
          <p className="muted">
            {data.points.length.toLocaleString()} listings sampled from the training snapshot (2026-09-22). These are
            asking prices, not what guests paid. Filter, hover a dot, or click the map to light up a district.
          </p>
        </div>
      </div>

      <div className="market-grid">
        <div className="card market-map">
          <CityGlow data={data} filter={filter} highlightDistrict={district} onHover={onHover}
                    showBorders onPickDistrict={setDistrict} />
          {district != null && (
            <div className="district-badge">
              <span>{data.districts[district]}</span>
              <button type="button" aria-label="Clear district" onClick={() => setDistrict(null)}>×</button>
            </div>
          )}
          {hover && (
            <div className="hover-card" style={{ left: hover.x, top: hover.y }}>
              <strong style={{ color: TIERS[tierOf(hover.point[2])].color }}>{baht(hover.point[2])}</strong>
              {roomLabel(data.room_types[hover.point[3]])}
              <div className="muted">{data.districts[hover.point[4]]}</div>
            </div>
          )}
          <span className="map-corner">{selected.length.toLocaleString()} shown · click the map to select a district · lines: BTS & MRT</span>
        </div>

        <div>
          <div className="card">
            <div className="filter-group">
              <span className="label">Room type</span>
              <div className="chips">
                {data.room_types.map((r, i) => (
                  <button key={r} type="button" className={`chip ${rooms.has(i) ? "on" : ""}`} aria-pressed={rooms.has(i)}
                          onClick={() => setRooms((s) => toggle(s, i))}>{roomLabel(r)}</button>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <span className="label">Price band</span>
              <div className="chips">
                {TIERS.map((t, i) => (
                  <button key={t.label} type="button" className={`chip ${tiers.has(i) ? "on" : ""}`} aria-pressed={tiers.has(i)}
                          onClick={() => setTiers((s) => toggle(s, i))}>
                    <i style={{ background: t.color, color: t.color }} />{t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <label className="field">
                <span className="label">District</span>
                <select value={district ?? ""} onChange={(e) => setDistrict(e.target.value === "" ? null : Number(e.target.value))}>
                  <option value="">All of Bangkok</option>
                  {data.districts.map((d, i) => <option key={d} value={i}>{d}</option>)}
                </select>
              </label>
            </div>
            {(rooms.size > 0 || tiers.size > 0 || district != null) && (
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 14 }}
                      onClick={() => { setRooms(new Set()); setTiers(new Set()); setDistrict(null); }}>
                Reset filters
              </button>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <h3>{district != null ? data.districts[district] : "Selection"}</h3>
              <span className="muted small">{prices.length.toLocaleString()} listings in sample</span>
            </div>
            <div className="stat-row">
              <Stat label="Low (p10)" value={quantile(prices, 0.1)} tone="c-teal" />
              <Stat label="Median" value={quantile(prices, 0.5)} tone="c-mango" />
              <Stat label="High (p90)" value={quantile(prices, 0.9)} tone="c-pink" />
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-head">
          <h3>District board</h3>
          <span className="muted small">Median asking price per night · districts with 15+ listings in the sample · click a row to light it up</span>
        </div>
        <div className="board table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th className={`sortable ${sort.key === "name" ? "sorted" : ""}`} onClick={() => sortBy("name")}>District{sortMark("name")}</th>
                <th className={`sortable num ${sort.key === "median" ? "sorted" : ""}`} onClick={() => sortBy("median")}>Median{sortMark("median")}</th>
                <th className={`sortable num ${sort.key === "count" ? "sorted" : ""}`} onClick={() => sortBy("count")}>Listings{sortMark("count")}</th>
              </tr>
            </thead>
            <tbody>
              {(allRows ? board : board.filter((r, i) => i < 12 || r.idx === district)).map((r) => (
                <tr key={r.idx} className={district === r.idx ? "active" : ""} aria-selected={district === r.idx}
                    onClick={() => setDistrict(district === r.idx ? null : r.idx)}>
                  <td>{r.name}</td>
                  <td className="num"><span className="board-bar" style={{ width: `${(r.median / maxMedian) * 80}px` }} />{baht(r.median)}</td>
                  <td className="num">{r.count.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ShowMore total={board.length} shown={allRows ? board.length : Math.min(12, board.length)} expanded={allRows}
                  onToggle={() => setAllRows(!allRows)} noun="districts" />
      </div>
    </div>
  );
}
