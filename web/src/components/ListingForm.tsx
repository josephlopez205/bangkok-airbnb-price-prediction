import { useState, type ReactNode } from "react";
import type { Comparable, Metadata } from "../api";
import type { ListingForm as Listing } from "../listing";
import Disclosure, { ShowMore } from "./Disclosure";
import LocationMap from "./LocationMap";

const COMMON_AMENITIES = 12;

type Errors = Partial<Record<keyof Listing, string>>;

interface Props {
  meta: Metadata;
  form: Listing;
  errors: Errors;
  comparables: Comparable[];
  districtHint: string | null;
  set: <K extends keyof Listing>(key: K, value: Listing[K]) => void;
  onPick: (lat: number, lon: number) => void;
}

function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="form-section">
      <div className="form-section-head">
        <h3>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function FieldError({ msg }: { msg?: string }) {
  return msg ? <span className="field-error" role="alert">{msg}</span> : null;
}

function Stepper({ label, value, min, max, step = 1, onChange, error }: {
  label: string; value: number; min: number; max: number; step?: number;
  onChange: (v: number) => void; error?: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className={`field ${error ? "has-error" : ""}`}>
      <span className="label">{label}</span>
      <div className="stepper">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min}
                onClick={() => onChange(clamp(+(value - step).toFixed(1)))}>−</button>
        <input type="number" value={value} min={min} max={max} step={step} aria-label={label}
               onChange={(e) => e.target.value !== "" && onChange(clamp(Number(e.target.value)))} />
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max}
                onClick={() => onChange(clamp(+(value + step).toFixed(1)))}>+</button>
      </div>
      <FieldError msg={error} />
    </div>
  );
}

export default function ListingForm({ meta, form, errors, comparables, districtHint, set, onPick }: Props) {
  const [customAmenity, setCustomAmenity] = useState("");
  const [showHost, setShowHost] = useState(false);
  const [allAmenities, setAllAmenities] = useState(false);
  const amenityOptions = [...meta.amenities, ...form.amenities.filter((a) => !meta.amenities.includes(a))];
  // Folded: the most common amenities plus anything already selected, in list order.
  const common = new Set(meta.amenities.slice(0, COMMON_AMENITIES));
  const visibleAmenities = allAmenities ? amenityOptions : amenityOptions.filter((a) => common.has(a) || form.amenities.includes(a));
  const moreDetailsSummary = [
    `${form.minimum_nights}–${form.maximum_nights} nights`,
    form.description.trim() ? "description added" : "no description",
    form.host_is_superhost ? "superhost" : "new host",
  ].join(" · ");

  const toggleAmenity = (a: string) =>
    set("amenities", form.amenities.includes(a) ? form.amenities.filter((x) => x !== a) : [...form.amenities, a]);

  const addCustom = () => {
    const a = customAmenity.trim();
    if (a && !form.amenities.includes(a)) set("amenities", [...form.amenities, a]);
    setCustomAmenity("");
  };

  return (
    <div className="listing-form">
      <Section title="Location" aside={form.latitude != null && (
        <span className="muted small mono">{form.latitude.toFixed(4)}, {form.longitude?.toFixed(4)}</span>
      )}>
        <LocationMap position={form.latitude != null && form.longitude != null ? [form.latitude, form.longitude] : null}
                     comparables={comparables} onPick={onPick} />
        <FieldError msg={errors.latitude ?? errors.longitude} />
        <label className={`field ${errors.neighbourhood_cleansed ? "has-error" : ""}`}>
          <span className="label">
            District {districtHint && form.neighbourhood_cleansed === districtHint &&
              <span className="pill">from map</span>}
          </span>
          <select value={form.neighbourhood_cleansed} onChange={(e) => set("neighbourhood_cleansed", e.target.value)}>
            <option value="">Select a district…</option>
            {meta.neighbourhoods.map((n) => <option key={n}>{n}</option>)}
          </select>
          <FieldError msg={errors.neighbourhood_cleansed} />
        </label>
      </Section>

      <Section title="Property">
        <div className="field">
          <span className="label">Room type</span>
          <div className="segmented" role="radiogroup" aria-label="Room type">
            {meta.room_types.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={form.room_type === r}
                      className={form.room_type === r ? "on" : ""} onClick={() => set("room_type", r)}>
                {r === "Entire home/apt" ? "Entire place" : r}
              </button>
            ))}
          </div>
          <FieldError msg={errors.room_type} />
        </div>
        <label className={`field ${errors.property_type ? "has-error" : ""}`}>
          <span className="label">Property type</span>
          <select value={form.property_type} onChange={(e) => set("property_type", e.target.value)}>
            <option value="" disabled>Choose a property type</option>
            {form.property_type && !meta.all_property_types.includes(form.property_type) && (
              <option value={form.property_type}>{form.property_type}</option>
            )}
            <optgroup label="Most common">
              {meta.property_types.map((p) => <option key={p} value={p}>{p}</option>)}
            </optgroup>
            <optgroup label="All types">
              {meta.all_property_types.filter((p) => !meta.property_types.includes(p))
                .map((p) => <option key={p} value={p}>{p}</option>)}
            </optgroup>
          </select>
          <FieldError msg={errors.property_type} />
        </label>
        <div className="grid-4">
          <Stepper label="Guests" value={form.accommodates} min={1} max={16}
                   onChange={(v) => set("accommodates", v)} error={errors.accommodates} />
          <Stepper label="Bedrooms" value={form.bedrooms} min={0} max={50}
                   onChange={(v) => set("bedrooms", v)} error={errors.bedrooms} />
          <Stepper label="Beds" value={form.beds} min={0} max={60}
                   onChange={(v) => set("beds", v)} error={errors.beds} />
          <Stepper label="Bathrooms" value={form.bathrooms} min={0.5} max={20} step={0.5}
                   onChange={(v) => set("bathrooms", v)} error={errors.bathrooms} />
        </div>
        <label className="check">
          <input type="checkbox" checked={form.bathroomShared} onChange={(e) => set("bathroomShared", e.target.checked)} />
          Bathroom is shared with other guests or the host
        </label>
      </Section>

      <Section title="Amenities" aside={<span className="muted small">{form.amenities.length} selected</span>}>
        <div className="chips">
          {visibleAmenities.map((a) => (
            <button key={a} type="button" className={`chip ${form.amenities.includes(a) ? "on" : ""}`}
                    aria-pressed={form.amenities.includes(a)} onClick={() => toggleAmenity(a)}>
              {a}
            </button>
          ))}
        </div>
        <ShowMore total={amenityOptions.length} shown={visibleAmenities.length} expanded={allAmenities}
                  onToggle={() => setAllAmenities(!allAmenities)} noun="amenities" />
        {allAmenities && (
          <div className="inline-add">
            <input type="text" value={customAmenity} placeholder="Not listed? Add it, e.g. Private pool"
                   onChange={(e) => setCustomAmenity(e.target.value)}
                   onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={addCustom} disabled={!customAmenity.trim()}>
              Add
            </button>
          </div>
        )}
        <FieldError msg={errors.amenities} />
      </Section>

      <Disclosure title={<>More details <span className="muted">(optional)</span></>} summary={moreDetailsSummary}
                  forceOpen={!!errors.minimum_nights || !!errors.description}>
      <Section title="Stay rules">
        <div className="grid-2">
          <label className={`field ${errors.minimum_nights ? "has-error" : ""}`}>
            <span className="label">Minimum nights</span>
            <input type="number" min={1} max={1125} value={form.minimum_nights}
                   onChange={(e) => set("minimum_nights", Number(e.target.value))} />
          </label>
          <label className="field">
            <span className="label">Maximum nights</span>
            <input type="number" min={1} value={form.maximum_nights}
                   onChange={(e) => set("maximum_nights", Number(e.target.value))} />
          </label>
        </div>
        <FieldError msg={errors.minimum_nights} />
        {form.minimum_nights >= 28 && (
          <p className="muted small">Monthly-stay listings are priced per night like the rest of the market data.</p>
        )}
      </Section>

      <Section title="Listing description">
        <label className="field">
          <span className="label">Description <span className="muted">(optional, as the host wrote it)</span></span>
          <textarea rows={3} value={form.description} maxLength={5000}
                    onChange={(e) => set("description", e.target.value)}
                    placeholder="Paste the listing description; words like 'luxury', 'BTS' or 'pool' move the price." />
        </label>
      </Section>

      <section className="form-section">
        <button type="button" className="disclosure" aria-expanded={showHost} onClick={() => setShowHost(!showHost)}>
          <span>{showHost ? "▾" : "▸"}</span> Host profile <span className="muted">(optional)</span>
        </button>
        {showHost && (
          <div className="host-fields">
            <label className="check"><input type="checkbox" checked={form.host_is_superhost}
              onChange={(e) => set("host_is_superhost", e.target.checked)} /> Superhost</label>
            <label className="check"><input type="checkbox" checked={form.host_identity_verified}
              onChange={(e) => set("host_identity_verified", e.target.checked)} /> Identity verified</label>
            <label className="check"><input type="checkbox" checked={form.host_has_profile_pic}
              onChange={(e) => set("host_has_profile_pic", e.target.checked)} /> Has a profile photo</label>
            <p className="muted small">New hosts are assumed to have no other listings. Host details barely affect the suggestion.</p>
          </div>
        )}
      </section>
      </Disclosure>
    </div>
  );
}
