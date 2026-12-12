// What-if levers: the same listing with one thing changed, priced by the model in one batch.
import { useState } from "react";
import { baht, signedPct } from "../format";
import { ShowMore } from "./Disclosure";
import type { ListingForm } from "../listing";
import { SkeletonRows } from "./Skeleton";

export interface Lever {
  id: string;
  label: string;
  detail: string;
  form: ListingForm;
}

export interface LeverResult extends Lever {
  price: number;
}

const AMENITY_LEVERS = ["Pool", "Gym", "Dedicated workspace", "Free parking on premises"];

export function buildLevers(f: ListingForm, knownAmenities: string[]): Lever[] {
  const levers: Lever[] = [];
  if (f.accommodates < 16) {
    levers.push({ id: "guests", label: "One more guest", detail: `${f.accommodates} → ${f.accommodates + 1} guests`,
      form: { ...f, accommodates: f.accommodates + 1, beds: Math.max(f.beds, Math.ceil((f.accommodates + 1) / 2)) } });
  }
  levers.push({ id: "bedroom", label: "One more bedroom", detail: `${f.bedrooms} → ${f.bedrooms + 1} bedrooms, one more bed`,
    form: { ...f, bedrooms: f.bedrooms + 1, beds: f.beds + 1 } });
  for (const a of AMENITY_LEVERS.filter((x) => knownAmenities.includes(x)).slice(0, 2)) {
    const has = f.amenities.includes(a);
    levers.push({ id: `amenity-${a}`, label: has ? `Without ${a.toLowerCase()}` : `Add ${a.toLowerCase()}`,
      detail: has ? "Remove it from the amenities" : "Add it to the amenities",
      form: { ...f, amenities: has ? f.amenities.filter((x) => x !== a) : [...f.amenities, a] } });
  }
  levers.push(f.minimum_nights < 28
    ? { id: "monthly", label: "Monthly stays only", detail: `Minimum stay ${f.minimum_nights} → 30 nights`,
        form: { ...f, minimum_nights: 30, maximum_nights: Math.max(f.maximum_nights, 30) } }
    : { id: "nightly", label: "Allow one-night stays", detail: `Minimum stay ${f.minimum_nights} → 1 night`,
        form: { ...f, minimum_nights: 1 } });
  levers.push({ id: "bath", label: f.bathroomShared ? "Private bathroom" : "Shared bathroom",
    detail: f.bathroomShared ? "The bathroom is no longer shared" : "Guests share the bathroom",
    form: { ...f, bathroomShared: !f.bathroomShared } });
  return levers;
}

interface Props {
  base: number;
  results: LeverResult[] | null;
  loading: boolean;
  onApply: (form: ListingForm) => void;
}

const FOLDED = 3;

export default function PriceLevers({ base, results, loading, onApply }: Props) {
  const [all, setAll] = useState(false);
  if (!loading && !results?.length) return null;
  const maxAbs = Math.max(0.05, ...(results ?? []).map((r) => Math.abs(r.price / base - 1)));
  // Biggest movers first, so the folded view shows what matters most.
  const ranked = [...(results ?? [])].sort((a, b) => Math.abs(b.price - base) - Math.abs(a.price - base));
  const shown = all ? ranked : ranked.slice(0, FOLDED);

  return (
    <div className="card">
      <div className="card-head">
        <h3>Price levers</h3>
        <span className="muted small">The model's price for this listing with one thing changed</span>
      </div>
      {loading || !results ? <SkeletonRows rows={3} height={26} /> : (
        <ul className="levers">
          {shown.map((r, i) => {
            const d = r.price / base - 1;
            const dir = d >= 0 ? "up" : "down";
            return (
              <li key={r.id} className="lever">
                <span className="lever-name">{r.label}<small>{r.detail}</small></span>
                <span className="lever-track" aria-hidden="true">
                  <span className={`lever-bar ${dir}`}
                        style={{ width: `${(Math.abs(d) / maxAbs) * 50}%`, animationDelay: `${i * 60}ms` }} />
                </span>
                <span className={`lever-delta ${dir}`}>
                  {d >= 0 ? "+" : "−"}{baht(Math.abs(r.price - base))}<small>{signedPct(d, 1)}</small>
                </span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onApply(r.form)}
                        title="Load this change into the form">Apply</button>
              </li>
            );
          })}
        </ul>
      )}
      {results && <ShowMore total={ranked.length} shown={shown.length} expanded={all} onToggle={() => setAll(!all)} noun="levers" />}
      <p className="muted small" style={{ marginTop: 12 }}>
        Estimates from the same model, not guarantees. Apply a lever to load it into the form, then update the price.
      </p>
    </div>
  );
}
