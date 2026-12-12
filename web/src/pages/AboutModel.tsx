import type { Metadata } from "../api";
import Disclosure from "../components/Disclosure";
import KpiTile from "../components/KpiTile";
import { baht, pct } from "../format";

export default function AboutModel({ meta }: { meta: Metadata }) {
  const perf = meta.performance;
  const all = (perf.test_metrics ?? []).filter((r) => r.rows === "all rows");
  const model = all.find((r) => r.model !== "baseline_median");
  const base = all.find((r) => r.model === "baseline_median");
  const ci = Object.fromEntries((perf.test_ci ?? []).filter((r) => r.rows === "all rows").map((r) => [r.metric, r]));
  const drift = perf.drift ?? [];
  const bar = meta.deployment_bar;

  const checks = model && ci.improvement_pct && ci.improvement_baht ? [
    { label: `Average error at or below ${baht(bar.mae_baht)}`, value: baht(model.mae_baht), met: model.mae_baht <= bar.mae_baht },
    { label: `At least ${pct(bar.min_improvement)} better than the comparables baseline`, value: pct(ci.improvement_pct.estimate, 1),
      met: ci.improvement_pct.estimate >= bar.min_improvement },
    { label: "Improvement holds at the low end of the 95% interval", value: `+${baht(ci.improvement_baht.ci_low)}`,
      met: ci.improvement_baht.ci_low > 0 },
  ] : [];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="page-kicker">Under the hood</span>
          <h1>About the model</h1>
          <p className="muted">
            What the suggestion is based on, how accurate it was on listings it had never seen, and where to be careful.
          </p>
        </div>
      </div>

      <div className="callout callout-pilot">
        <span className="badge badge-pilot">Pilot</span>
        <div>
          <strong>Advisory only.</strong> {meta.model.status_note} Recorded decisions in the pilot log decide
          whether it moves beyond the pilot.
        </div>
      </div>

      {model && base && (
        <>
          <h2 className="section-title">Accuracy on held-out listings</h2>
          <div className="kpi-grid">
            <KpiTile label="Typical error" value={pct(model.median_abs_pct_error)}
                     hint={<>median miss, vs {pct(base.median_abs_pct_error)} for the baseline</>} tone="good" />
            <KpiTile label="Average error" value={baht(model.mae_baht)}
                     hint={ci.mae_model && <>95% CI {baht(ci.mae_model.ci_low)}–{baht(ci.mae_model.ci_high)}</>} />
            <KpiTile label="Baseline average error" value={baht(base.mae_baht)}
                     hint="median price for the district and room type" />
            <KpiTile label="Improvement over baseline" value={ci.improvement_pct ? pct(ci.improvement_pct.estimate, 1) : "–"}
                     hint={ci.improvement_pct && <>95% CI {pct(ci.improvement_pct.ci_low)}–{pct(ci.improvement_pct.ci_high)}</>} tone="good" />
          </div>
          <p className="muted small">
            Measured once on {model.n.toLocaleString()} test listings from hosts the model never saw. The average error is
            pulled up by a small number of very expensive listings, which is why the typical (median) error is the better
            guide for an everyday listing.
          </p>
        </>
      )}

      <div className="about-grid">
        {checks.length > 0 && (
          <div className="card">
            <div className="card-head"><h3>Rollout bar</h3><span className="muted small">set before the model was built</span></div>
            <ul className="checks">
              {checks.map((c) => (
                <li key={c.label} className={c.met ? "met" : "unmet"}>
                  <span className="check-icon" aria-hidden>{c.met ? "✓" : "✕"}</span>
                  <span className="check-label">{c.label}</span>
                  <span className="check-value">{c.value}</span>
                </li>
              ))}
            </ul>
            <p className="muted small">
              {checks.every((c) => c.met) ? "All conditions met." : "Not all conditions are met, so suggestions stay advisory."}
            </p>
          </div>
        )}

        <div className="card">
          <div className="card-head"><h3>Where to be careful</h3></div>
          <ul className="careful">
            <li><strong>Room types:</strong> {meta.high_error_room_types.join(", ")} are harder to price than entire places.</li>
            <li><strong>Expensive listings:</strong> above {baht(meta.high_price_threshold)} the model tends to price too low. Treat the suggestion as a floor.</li>
            <li><strong>Districts:</strong> {meta.high_error_neighbourhoods.join(", ")}.</li>
            <li><strong>Seasonality:</strong> trained on the {meta.model.training_snapshot} snapshot (low season). The same listings asked about 7% more in March.</li>
            <li><strong>What it can't see:</strong> views, photos, renovation quality and anything not in the amenities list.</li>
          </ul>
        </div>

        {drift.length > 0 && (
          <div className="card span-2">
            <Disclosure title="Check on an earlier market snapshot"
                        summary={`2026-03-30, six months before training · still ${drift[0] ? pct(drift[0].improvement_pct, 1) : ""} better than the baseline on unseen listings`}>
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Listings</th>
                    <th className="num">Count</th>
                    <th className="num">Average error</th>
                    <th className="num">Baseline</th>
                    <th className="num">Improvement</th>
                    <th className="num">Inside 80% range</th>
                  </tr>
                </thead>
                <tbody>
                  {drift.map((d) => (
                    <tr key={d.segment}>
                      <td>{d.segment.charAt(0).toUpperCase() + d.segment.slice(1)}</td>
                      <td className="num">{d.n.toLocaleString()}</td>
                      <td className="num">{baht(d.model_mae_baht)}</td>
                      <td className="num">{baht(d.baseline_mae_baht)}</td>
                      <td className="num">{pct(d.improvement_pct, 1)}</td>
                      <td className="num">{pct(d.range_80_coverage)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </Disclosure>
          </div>
        )}
      </div>

      <p className="muted small model-id">
        Model {meta.model.name} · version <span className="mono">{meta.model.sha256.slice(0, 12)}</span> · trained on Inside Airbnb Bangkok, {meta.model.training_snapshot}
      </p>
    </div>
  );
}
