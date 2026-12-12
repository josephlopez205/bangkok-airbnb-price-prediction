import { useState } from "react";
import type { Comparable, Metadata, Prediction } from "../api";
import { baht, signedPct } from "../format";
import { roomLabel } from "../history";
import { useCountUp } from "../hooks/useCountUp";
import type { ListingForm } from "../listing";
import ComparablesTable from "./ComparablesTable";
import DecisionForm from "./DecisionForm";
import { ShowMore } from "./Disclosure";
import { IconCopy } from "./icons";
import PriceLevers, { type LeverResult } from "./PriceLevers";
import RangeBar from "./RangeBar";
import { useToast } from "./Toast";

interface Props {
  meta: Metadata;
  prediction: Prediction;
  comparables: Comparable[];
  compsMedian: number | null;
  listing: ListingForm;
  stale: boolean;
  levers: LeverResult[] | null;
  leversLoading: boolean;
  onApplyLever: (form: ListingForm) => void;
}

function summaryText(p: Prediction, listing: ListingForm, compsMedian: number | null) {
  const lines = [
    `Suggested asking price: ${baht(p.suggested_price_thb)} / night`,
    `Likely range (${Math.round(p.range_coverage * 100)}%): ${baht(p.range_thb[0])} – ${baht(p.range_thb[1])}`,
    `Listing: ${roomLabel(listing.room_type)}, ${listing.accommodates} guests, ${listing.bedrooms} bedroom(s), ${listing.neighbourhood_cleansed || "district not set"}`,
  ];
  if (compsMedian != null) lines.push(`Nearby comparables median: ${baht(compsMedian)}`);
  if (p.cautions.length) lines.push(`Check before publishing: ${p.cautions.join("; ")}`);
  lines.push("Talat (pilot): advisory, reviewed by an analyst before publishing.");
  return lines.join("\n");
}

export default function ResultCard({ meta, prediction, comparables, compsMedian, listing, stale, levers, leversLoading, onApplyLever }: Props) {
  const toast = useToast();
  const [allComps, setAllComps] = useState(false);
  const [explain, setExplain] = useState(false);
  const p = prediction.suggested_price_thb;
  const shown = useCountUp(p, { duration: 800 });
  const vsComps = compsMedian ? p / compsMedian - 1 : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText(prediction, listing, compsMedian));
      toast("Price summary copied to the clipboard");
    } catch {
      toast("Couldn't copy. Your browser blocked clipboard access.", "error");
    }
  };

  return (
    <div className={`result ${stale ? "is-stale" : ""}`}>
      {stale && (
        <div className="callout callout-info">Listing details changed. Update the suggestion to see the new price.</div>
      )}

      <div className="card price-card" key={p}>
        <div className="price-card-head">
          <div className="eyebrow">Suggested asking price</div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={copy}><IconCopy /> Copy summary</button>
        </div>
        <div className="price-hero">
          <span className="price-value" aria-label={baht(p)}>{baht(Math.round(shown))}</span>
          <span className="price-unit">/ night</span>
        </div>
        <p className="price-sub">
          Similar new listings usually ask between <strong>{baht(prediction.range_thb[0])}</strong> and{" "}
          <strong>{baht(prediction.range_thb[1])}</strong> ({Math.round(prediction.range_coverage * 100)}% range).
        </p>
        <RangeBar suggested={p} range={prediction.range_thb} comparables={comparables} />
        <button type="button" className="link-btn" style={{ marginTop: 10 }} aria-expanded={explain} onClick={() => setExplain(!explain)}>
          {explain ? "Hide explanation" : "What does this range mean?"}
        </button>
        {explain && (
          <p className="explain">
            On listings the model had never seen, the real asking price fell inside a range like this about
            {" "}{Math.round(prediction.range_coverage * 100)}% of the time (78.6% on an earlier market snapshot). The range is
            wider for listings that are harder to price. A suggestion is a starting point; comparables and your judgement
            decide the published price.
          </p>
        )}
        {vsComps != null && (
          <div className="vs-comps">
            <span>Nearby comparables median <strong>{baht(compsMedian)}</strong></span>
            <span className={`delta ${Math.abs(vsComps) > 0.25 ? "delta-big" : ""}`}>
              suggestion {signedPct(vsComps)}
            </span>
          </div>
        )}
      </div>

      {prediction.cautions.length > 0 && (
        <div className="card cautions">
          <h3><span aria-hidden="true">⚠</span> Check before publishing</h3>
          <ul>
            {prediction.cautions.map((c) => <li key={c}>{c.charAt(0).toUpperCase() + c.slice(1)}.</li>)}
          </ul>
        </div>
      )}

      {!stale && <PriceLevers base={p} results={levers} loading={leversLoading} onApply={onApplyLever} />}

      <div className="card">
        <div className="card-head">
          <h3>Nearby comparables</h3>
          <span className="muted small">Same room type, closest first · from the training snapshot ({meta.model.training_snapshot})</span>
        </div>
        {comparables.length ? (
          <>
            <ComparablesTable comparables={allComps ? comparables : comparables.slice(0, 3)} />
            <ShowMore total={comparables.length} shown={allComps ? comparables.length : 3} expanded={allComps}
                      onToggle={() => setAllComps(!allComps)} noun="comparables" />
          </>
        ) : <p className="muted">No comparable listings found nearby.</p>}
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Record your decision</h3>
          <span className="muted small">Pilot: how often analysts adjust the suggestion decides whether it ships</span>
        </div>
        <DecisionForm prediction={prediction} listing={listing} compsMedian={compsMedian}
                      reasons={meta.decision_reasons} />
      </div>
    </div>
  );
}
