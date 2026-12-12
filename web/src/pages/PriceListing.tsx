import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type Comparable, type Metadata, type Prediction } from "../api";
import ListingForm from "../components/ListingForm";
import { buildLevers, type LeverResult } from "../components/PriceLevers";
import ResultCard from "../components/ResultCard";
import { useToast } from "../components/Toast";
import { baht, median } from "../format";
import { clearDraft, loadDraft, pushHistory, roomLabel, saveDraft, type HistoryEntry } from "../history";
import { MOD_KEY, useSubmitShortcut } from "../hooks/useShortcuts";
import { EMPTY_LISTING, EXAMPLE_LISTING, splitErrors, toApiPayload, type ListingForm as Listing } from "../listing";
import type { Reopen } from "./Tool";

interface Props {
  meta: Metadata;
  email: string;
  history: HistoryEntry[];
  reopen: Reopen | null;
  onReopenConsumed: () => void;
  onHistory: (h: HistoryEntry[]) => void;
  onOpen: (form: Listing) => void;
}

const sameForm = (a: Listing, b: Listing) => JSON.stringify(a) === JSON.stringify(b);

export default function PriceListing({ meta, email, history, reopen, onReopenConsumed, onHistory, onOpen }: Props) {
  const toast = useToast();
  const [form, setForm] = useState<Listing>(() => reopen?.form ?? loadDraft(email) ?? EMPTY_LISTING);
  const [draftRestored, setDraftRestored] = useState(() => !reopen && !sameForm(form, EMPTY_LISTING));
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [comparables, setComparables] = useState<Comparable[]>([]);
  const [pricedForm, setPricedForm] = useState<Listing | null>(null);
  const [levers, setLevers] = useState<LeverResult[] | null>(null);
  const [leversLoading, setLeversLoading] = useState(false);
  const [districtHint, setDistrictHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<ReturnType<typeof splitErrors>>({ byField: {}, general: [] });
  const run = useRef(0);

  // Autosave the form as a draft (debounced).
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (sameForm(form, EMPTY_LISTING)) clearDraft(email);
      else saveDraft(email, form);
    }, 400);
    return () => window.clearTimeout(t);
  }, [form, email]);

  const set = useCallback(<K extends keyof Listing>(key: K, value: Listing[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, byField: { ...e.byField, [key]: undefined } }));
  }, []);

  const onPick = useCallback(async (lat: number, lon: number) => {
    setForm((f) => ({ ...f, latitude: lat, longitude: lon }));
    setErrors((e) => ({ ...e, byField: { ...e.byField, latitude: undefined, longitude: undefined } }));
    try {
      const { neighbourhood } = await api.locate(lat, lon);
      setDistrictHint(neighbourhood);
      setForm((f) => ({ ...f, neighbourhood_cleansed: neighbourhood }));
    } catch (e) {
      if (e instanceof ApiError) setErrors((s) => ({ ...s, byField: { ...s.byField, latitude: e.errors.join(" ") } }));
    }
  }, []);

  const getPrice = useCallback(async (target: Listing) => {
    if (target.latitude == null || target.longitude == null) {
      setErrors({ byField: { latitude: "Place the listing on the map first." }, general: [] });
      return;
    }
    const id = ++run.current;
    setLoading(true);
    setErrors({ byField: {}, general: [] });
    try {
      const [pred, comps] = await Promise.all([
        api.predict(toApiPayload(target)),
        api.comparables(target.latitude, target.longitude, target.room_type, target.accommodates),
      ]);
      if (id !== run.current) return;
      setPrediction(pred);
      setComparables(comps.comparables);
      setPricedForm(target);
      onHistory(pushHistory(email, target, pred));

      // What-if levers, in one batch request; quietly skipped if it fails.
      const variants = buildLevers(target, meta.amenities);
      setLevers(null);
      setLeversLoading(true);
      api.predictBatch(variants.map((v) => toApiPayload(v.form)))
        .then(({ predictions }) => {
          if (id === run.current) setLevers(variants.map((v, i) => ({ ...v, price: predictions[i].suggested_price_thb })));
        })
        .catch(() => id === run.current && setLevers(null))
        .finally(() => id === run.current && setLeversLoading(false));
    } catch (e) {
      if (id !== run.current) return;
      const split = e instanceof ApiError ? splitErrors(e.errors) : { byField: {}, general: ["Something went wrong."] };
      setErrors(split);
      toast("Couldn't price this listing. Check the highlighted fields.", "error");
    } finally {
      if (id === run.current) setLoading(false);
    }
  }, [email, meta.amenities, onHistory, toast]);

  // A listing reopened from History: load it and price it straight away.
  useEffect(() => {
    if (!reopen) return;
    setForm(reopen.form);
    setDraftRestored(false);
    setDistrictHint(null);
    onReopenConsumed();
    void getPrice(reopen.form);
  }, [reopen, onReopenConsumed, getPrice]);

  useSubmitShortcut(() => { if (!loading) void getPrice(form); });

  function reset(next: Listing) {
    run.current++;
    setForm(next);
    setPrediction(null);
    setComparables([]);
    setPricedForm(null);
    setLevers(null);
    setLeversLoading(false);
    setDistrictHint(null);
    setDraftRestored(false);
    setLoading(false);
    setErrors({ byField: {}, general: [] });
  }

  const stale = prediction != null && pricedForm !== form;
  const compsMedian = median(comparables.map((c) => c.price));
  const fieldErrorCount = Object.values(errors.byField).filter(Boolean).length;

  return (
    <div className="workbench">
      <div className="page-head">
        <div>
          <span className="page-kicker">Talat</span>
          <h1>Price a new listing</h1>
          <p className="muted">Place the listing, describe it, and get a suggested nightly price with nearby comparables.</p>
        </div>
        <div className="page-actions">
          {draftRestored && (
            <span className="draft-chip">
              Draft restored
              <button type="button" onClick={() => { reset(EMPTY_LISTING); clearDraft(email); toast("Draft cleared"); }}>Clear</button>
            </span>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => reset(EXAMPLE_LISTING)}>Load example</button>
          <button type="button" className="btn btn-ghost" onClick={() => reset(EMPTY_LISTING)}>Clear</button>
        </div>
      </div>

      <div className="workbench-grid">
        <div className="card form-card">
          <ListingForm meta={meta} form={form} errors={errors.byField} comparables={stale ? [] : comparables}
                       districtHint={districtHint} set={set} onPick={onPick} />
          <div className="form-footer">
            {(errors.general.length > 0 || fieldErrorCount > 0) && (
              <div className="callout callout-error" role="alert">
                {errors.general.length ? errors.general.join(" ") : "Fix the highlighted fields, then try again."}
              </div>
            )}
            <button type="button" className="btn btn-primary btn-lg" onClick={() => getPrice(form)} disabled={loading}>
              {loading ? "Pricing…" : prediction ? "Update suggestion" : "Get suggested price"}
            </button>
            <div className="form-footer-hint"><kbd>{MOD_KEY}</kbd><kbd>Enter</kbd> from anywhere</div>
          </div>
        </div>

        <div className="result-col">
          {prediction && pricedForm ? (
            <ResultCard meta={meta} prediction={prediction} comparables={comparables} compsMedian={compsMedian}
                        listing={pricedForm} stale={stale} levers={levers} leversLoading={leversLoading}
                        onApplyLever={(f) => { setForm(f); toast("Lever applied. Update the suggestion to re-price."); }} />
          ) : (
            <div className="card empty-state">
              <div className="empty-icon" aria-hidden>฿</div>
              <h3>{loading ? "Pricing…" : "No suggestion yet"}</h3>
              <p className="muted">
                Click the map to place the listing, fill in the property details, then press{" "}
                <strong>Get suggested price</strong>. You'll see the suggestion, a likely range, what would move it,
                and the nearby listings an analyst would normally check by hand.
              </p>
              <ol className="steps">
                <li>Place the listing on the map. The district fills in automatically.</li>
                <li>Set room type, guests, bedrooms and amenities.</li>
                <li>Review the suggestion against comparables, then record the price you publish.</li>
              </ol>
              {history.length > 0 && (
                <div className="recent-strip">
                  <h4>Recently priced</h4>
                  <div className="recent-list">
                    {history.slice(0, 3).map((h) => (
                      <button key={h.id} type="button" className="recent-item" onClick={() => onOpen(h.form)}>
                        <span>
                          {h.form.neighbourhood_cleansed || "Unknown district"}
                          <span className="muted small"> · {roomLabel(h.form.room_type)} · {h.form.accommodates} guests</span>
                        </span>
                        <strong>{baht(h.suggested)}</strong>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
