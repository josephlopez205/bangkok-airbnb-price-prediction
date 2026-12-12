import { useEffect, useState } from "react";
import { useToast } from "./Toast";
import { api, ApiError, type Decision, type Prediction } from "../api";
import { baht, signedPct } from "../format";
import { toApiPayload, type ListingForm } from "../listing";

interface Props {
  prediction: Prediction;
  listing: ListingForm;
  compsMedian: number | null;
  reasons: Record<string, string>;
}

export default function DecisionForm({ prediction, listing, compsMedian, reasons }: Props) {
  const toast = useToast();
  const suggested = prediction.suggested_price_thb;
  const [finalPrice, setFinalPrice] = useState(String(suggested));
  const [reason, setReason] = useState("accepted");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Decision | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [adjusting, setAdjusting] = useState(false);

  // A new suggestion starts a new decision.
  useEffect(() => {
    setFinalPrice(String(suggested));
    setReason("accepted");
    setNote("");
    setSaved(null);
    setErrors([]);
    setAdjusting(false);
  }, [prediction, suggested]);

  const value = Number(finalPrice);
  const valid = Number.isFinite(value) && value >= 1;
  const adjustment = valid ? value / suggested - 1 : 0;
  const changed = valid && Math.abs(adjustment) >= 0.005;

  useEffect(() => {
    if (changed && reason === "accepted") setReason("");
    if (!changed && reason === "") setReason("accepted");
  }, [changed, reason]);

  async function save() {
    setSaving(true);
    setErrors([]);
    try {
      const d = await api.recordDecision({
        listing: toApiPayload(listing),
        suggested_price: suggested,
        range_low: prediction.range_thb[0],
        range_high: prediction.range_thb[1],
        n_cautions: prediction.cautions.length,
        final_price: value,
        reason,
        note,
      });
      setSaved(d);
      toast(`Decision recorded: ${baht(d.final_price)} published`);
    } catch (e) {
      setErrors(e instanceof ApiError ? e.errors : ["Could not save the decision."]);
    } finally {
      setSaving(false);
    }
  }

  if (saved) {
    return (
      <div className="callout callout-success">
        <strong>Recorded: {baht(saved.final_price)} published.</strong>{" "}
        {Math.abs(saved.adjustment_pct) < 0.005
          ? "Accepted as suggested."
          : `${signedPct(saved.adjustment_pct)} vs the suggestion (${reasons[saved.reason]}).`}{" "}
        It now counts toward the <a href="#log">pilot log</a>.
      </div>
    );
  }

  // Folded: most of the time the analyst accepts, so that is one click; adjusting opens the form.
  if (!adjusting) {
    return (
      <div className="decision">
        <div className="quick-decision">
          <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>
            {saving ? "Saving…" : `Publish at ${baht(suggested)}`}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setAdjusting(true)}>Adjust the price…</button>
        </div>
        {errors.length > 0 && <div className="callout callout-error">{errors.join(" ")}</div>}
      </div>
    );
  }

  return (
    <div className="decision">
      <div className="field-row">
        <label className="field grow">
          <span className="label">Price you'll publish (THB / night)</span>
          <input type="number" min={1} step={10} value={finalPrice} inputMode="numeric"
                 onChange={(e) => setFinalPrice(e.target.value)} />
        </label>
        <div className="quick-picks">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFinalPrice(String(suggested))}>
            Use suggestion
          </button>
          {compsMedian != null && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFinalPrice(String(Math.round(compsMedian / 10) * 10))}>
              Use comparables median
            </button>
          )}
        </div>
      </div>
      {changed && (
        <p className={`adjustment ${Math.abs(adjustment) > 0.2 ? "big" : ""}`}>
          {signedPct(adjustment)} vs the suggestion
          {Math.abs(adjustment) > 0.2 && " — a large override; a short note helps the model team."}
        </p>
      )}
      <div className="field-row">
        <label className="field grow">
          <span className="label">Why</span>
          <select value={reason} onChange={(e) => setReason(e.target.value)}>
            {!changed && <option value="accepted">{reasons.accepted}</option>}
            {changed && <option value="" disabled>Choose a reason…</option>}
            {changed && Object.entries(reasons).filter(([k]) => k !== "accepted").map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span className="label">Note <span className="muted">(optional)</span></span>
        <input type="text" maxLength={500} value={note} placeholder="e.g. private rooftop pool not in amenities"
               onChange={(e) => setNote(e.target.value)} />
      </label>
      {errors.length > 0 && <div className="callout callout-error">{errors.join(" ")}</div>}
      <div className="quick-decision" style={{ marginTop: 16 }}>
        <button type="button" className="btn btn-primary" disabled={!valid || !reason || saving} onClick={save}>
          {saving ? "Saving…" : "Record decision"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => { setFinalPrice(String(suggested)); setAdjusting(false); }}>
          Cancel
        </button>
      </div>
    </div>
  );
}
