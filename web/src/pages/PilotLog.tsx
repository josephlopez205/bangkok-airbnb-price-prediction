import { useEffect, useState } from "react";
import { api, ApiError, type Decision, type DecisionSummary, type Metadata } from "../api";
import { AdjustmentHistogram, AdjustmentTimeline } from "../components/AdjustmentChart";
import { ShowMore } from "../components/Disclosure";
import KpiTile from "../components/KpiTile";
import Skeleton, { SkeletonRows } from "../components/Skeleton";
import { baht, pct, shortDate, signedPct } from "../format";

export default function PilotLog({ meta }: { meta: Metadata }) {
  const [data, setData] = useState<{ summary: DecisionSummary; decisions: Decision[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [allRows, setAllRows] = useState(false);

  useEffect(() => {
    api.decisions().then(setData).catch((e: ApiError) => setError(e.errors.join(" ")));
  }, []);

  if (error) return <div className="page"><PageHead /><div className="callout callout-error">{error}</div></div>;
  if (!data) return <LoadingLog />;

  const { summary: s, decisions } = data;
  const t = s.thresholds;
  const tone = s.override_status === "alert" ? "alert" : s.override_status === "warn" ? "warn"
    : s.override_status === "ok" ? "good" : "neutral";
  const reasons = Object.entries(s.reasons ?? {}).sort((a, b) => b[1] - a[1]);
  const maxReason = Math.max(1, ...reasons.map(([, n]) => n));

  return (
    <div className="page">
      <PageHead />

      <div className="kpi-grid">
        <KpiTile label="Listings priced" value={null} count={{ to: s.count, format: (n) => Math.round(n).toLocaleString() }}
                 hint="decisions recorded in the pilot" />
        <KpiTile label="Accepted as suggested" value={null} count={{ to: s.accepted_share, format: (n) => pct(n) }}
                 hint="published within 0.5% of the suggestion" />
        <KpiTile label="Typical adjustment" value={null} count={{ to: s.median_abs_adjustment, format: (n) => pct(n, 1) }}
                 hint="median size of the change, up or down" />
        <KpiTile label={`Overridden by more than ${pct(t.size)}`} value={null}
                 count={{ to: s.large_override_share, format: (n) => pct(n) }} tone={tone}
                 hint={<>Review at {pct(t.warn)}, act at {pct(t.alert)} (monitoring plan)</>} />
      </div>

      {s.count === 0 ? (
        <div className="card empty-state">
          <h3>No decisions yet</h3>
          <p className="muted">Price a listing and record the price you publish. It will show up here.</p>
          <a className="btn btn-primary" href="#price">Price a listing</a>
        </div>
      ) : (
        <>
        <div className="chart-grid">
          <div className="card">
            <div className="card-head">
              <h3>Adjustments over time</h3>
              <span className="muted small">dots: each decision · line: average size of the last 5 · shaded: beyond {pct(t.size)}</span>
            </div>
            <AdjustmentTimeline decisions={decisions} threshold={t.size} />
          </div>
          <div className="card">
            <div className="card-head"><h3>How far analysts moved the price</h3><span className="muted small">% vs suggestion</span></div>
            <AdjustmentHistogram decisions={decisions} threshold={t.size} />
          </div>
        </div>
        <div className="log-grid">
          <div className="card">
            <div className="card-head"><h3>Recent decisions</h3><span className="muted small">newest first</span></div>
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Listing</th>
                    <th className="num">Suggested</th>
                    <th className="num">Published</th>
                    <th className="num">Change</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {(allRows ? decisions : decisions.slice(0, 8)).map((d, i) => (
                    <tr key={`${d.timestamp}-${i}`}>
                      <td className="nowrap">{shortDate(d.timestamp)}</td>
                      <td>
                        {d.neighbourhood || "–"}
                        <div className="muted small">{d.room_type} · {d.accommodates} guests</div>
                      </td>
                      <td className="num">{baht(d.suggested_price)}</td>
                      <td className="num strong">{baht(d.final_price)}</td>
                      <td className={`num ${Math.abs(d.adjustment_pct) > t.size ? "text-warn" : ""}`}>
                        {Math.abs(d.adjustment_pct) < 0.005 ? "—" : signedPct(d.adjustment_pct)}
                      </td>
                      <td>
                        {meta.decision_reasons[d.reason] ?? d.reason}
                        {d.note && <div className="muted small">{d.note}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ShowMore total={decisions.length} shown={allRows ? decisions.length : Math.min(8, decisions.length)}
                      expanded={allRows} onToggle={() => setAllRows(!allRows)} noun="decisions" />
          </div>

          <div className="card">
            <div className="card-head"><h3>Why analysts adjust</h3></div>
            <ul className="bars">
              {reasons.map(([k, n]) => (
                <li key={k}>
                  <div className="bar-label"><span>{meta.decision_reasons[k] ?? k}</span><span className="muted">{n}</span></div>
                  <div className="bar"><span style={{ width: `${(n / maxReason) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
        </>
      )}
    </div>
  );
}

function PageHead() {
  return (
    <div className="page-head">
      <div>
        <span className="page-kicker">Pilot</span>
        <h1>Pilot log</h1>
        <p className="muted">
          Every price an analyst records. How often, and how far, analysts override the suggestion is the
          evidence for whether the model is ready to roll out.
        </p>
      </div>
    </div>
  );
}

// Same layout as the loaded page (heading, four KPI tiles, two chart cards, the table), so nothing
// jumps or resizes when the decisions arrive.
function LoadingLog() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading the pilot log">
      <PageHead />
      <div className="kpi-grid">
        {[0, 1, 2, 3].map((i) => (
          <div className="kpi kpi-loading" key={i}>
            <Skeleton width="55%" height={13} style={{ margin: "2px 0" }} />
            <Skeleton width="40%" height={34} style={{ margin: "9px 0 10px" }} />
            <Skeleton width="85%" height={11} style={{ margin: "2px 0 6px" }} />
            <Skeleton width="50%" height={11} />
          </div>
        ))}
      </div>
      <div className="chart-grid">
        <div className="card"><Skeleton width="40%" height={16} /><Skeleton height={227} style={{ marginTop: 22 }} /></div>
        <div className="card"><Skeleton width="55%" height={16} /><Skeleton height={227} style={{ marginTop: 22 }} /></div>
      </div>
      <div className="card"><Skeleton width="30%" height={16} style={{ marginBottom: 22 }} /><SkeletonRows rows={5} /></div>
    </div>
  );
}
