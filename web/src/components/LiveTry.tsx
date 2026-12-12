// "Try it now": a mini pricer on the landing page that asks the real model. If the pricing
// service is unreachable it falls back to the district's market median, and says so.
import { useEffect, useMemo, useState } from "react";
import { api, type Prediction } from "../api";
import type { CityData } from "../cityData";
import { baht } from "../format";
import { useCountUp } from "../hooks/useCountUp";
import { EMPTY_LISTING, toApiPayload } from "../listing";
import { Link } from "../router";

const ROOMS = [
  { id: "Entire home/apt", label: "Entire place", property: "Entire condo" },
  { id: "Private room", label: "Private room", property: "Private room in condo" },
  { id: "Hotel room", label: "Hotel room", property: "Room in hotel" },
];
const EXTRAS = ["Pool", "Gym", "Kitchen"];

type Result = { kind: "model"; p: Prediction } | { kind: "median"; value: number } | null;

// A krathong (a floating lantern-boat): each new price launches a fresh one onto the water.
function Krathong() {
  return (
    <div className="krathong">
      <span className="krathong-ripple" />
      <svg viewBox="0 0 80 64" width="80" height="64">
        <path d="M40 4 Q43 10 40 16 Q37 10 40 4 Z" fill="#ffe0a8" className="is-lantern" />
        <rect x="38" y="15" width="4" height="13" rx="1.5" fill="#f3e9dc" />
        <path d="M14 40 Q20 22 30 34 Q34 18 40 30 Q46 18 50 34 Q60 22 66 40 Z" fill="#35c2b9" />
        <path d="M22 40 Q28 28 34 38 Q40 26 46 38 Q52 28 58 40 Z" fill="#f4b54a" />
        <path d="M8 42 Q40 60 72 42 L68 48 Q40 64 12 48 Z" fill="#138a8a" />
      </svg>
    </div>
  );
}

export default function LiveTry({ data, ctaHref }: { data: CityData; ctaHref: string }) {
  const districts = useMemo(() => data.district_stats.slice(0, 10), [data]);
  const [district, setDistrict] = useState(districts[0]?.name ?? "");
  const [room, setRoom] = useState(ROOMS[0].id);
  const [guests, setGuests] = useState(2);
  const [extras, setExtras] = useState<string[]>(["Pool", "Gym"]);
  const [result, setResult] = useState<Result>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = districts.find((x) => x.name === district);
    if (!d) return;
    const r = ROOMS.find((x) => x.id === room)!;
    const bedrooms = Math.max(1, Math.ceil(guests / 2) - (room === "Entire home/apt" ? 0 : 1));
    const form = {
      ...EMPTY_LISTING,
      latitude: d.lat, longitude: d.lon, neighbourhood_cleansed: d.name,
      room_type: r.id, property_type: r.property,
      accommodates: guests, bedrooms, beds: Math.max(1, Math.ceil(guests / 2)), bathrooms: 1,
      minimum_nights: 2,
      amenities: ["Wifi", "Air conditioning", "Elevator", ...extras],
    };
    let live = true;
    setBusy(true);
    const t = window.setTimeout(() => {
      api.predict(toApiPayload(form))
        .then((p) => live && setResult({ kind: "model", p }))
        .catch(() => {
          // Fallback: the market median for this district and room type (only when it rests on
          // enough listings), otherwise for the whole district.
          const byRoom = d.by_room[r.id];
          if (live) setResult({ kind: "median", value: byRoom && byRoom.count >= 20 ? byRoom.median : d.median });
        })
        .finally(() => live && setBusy(false));
    }, 350);
    return () => { live = false; window.clearTimeout(t); };
  }, [district, room, guests, extras, districts]);

  const value = result?.kind === "model" ? result.p.suggested_price_thb : result?.kind === "median" ? result.value : null;
  const shown = useCountUp(value, { duration: 700 });

  return (
    <div className="try">
      <div className="try-form">
        <label className="try-field">
          <span>District</span>
          <select value={district} onChange={(e) => setDistrict(e.target.value)}>
            {districts.map((d) => <option key={d.name}>{d.name}</option>)}
          </select>
        </label>
        <div className="try-field">
          <span>Room type</span>
          <div className="try-seg" role="radiogroup" aria-label="Room type">
            {ROOMS.map((r) => (
              <button key={r.id} type="button" role="radio" aria-checked={room === r.id}
                      className={room === r.id ? "on" : ""} onClick={() => setRoom(r.id)}>{r.label}</button>
            ))}
          </div>
        </div>
        <div className="try-field">
          <span>Guests</span>
          <div className="try-stepper">
            <button type="button" aria-label="Fewer guests" disabled={guests <= 1} onClick={() => setGuests(guests - 1)}>−</button>
            <output aria-live="polite">{guests}</output>
            <button type="button" aria-label="More guests" disabled={guests >= 8} onClick={() => setGuests(guests + 1)}>+</button>
          </div>
        </div>
        <div className="try-field">
          <span>Extras</span>
          <div className="try-toggles">
            {EXTRAS.map((x) => {
              const on = extras.includes(x);
              return (
                <button key={x} type="button" aria-pressed={on} className={on ? "on" : ""}
                        onClick={() => setExtras(on ? extras.filter((e) => e !== x) : [...extras, x])}>{x}</button>
              );
            })}
          </div>
        </div>
      </div>

      <div className={`try-result ${busy ? "is-busy" : ""}`} aria-live="polite">
        <span className="try-eyebrow">
          {result?.kind === "median" ? "Market median (pricing service offline)" : "Suggested price · live from the model"}
        </span>
        <strong className="try-price">{value == null ? "฿—" : baht(Math.round(shown / 10) * 10)}<small>/night</small></strong>
        {result?.kind === "model" && (
          <span className="try-range">
            Likely {baht(result.p.range_thb[0])} – {baht(result.p.range_thb[1])}
            {result.p.cautions.length > 0 && <em> · {result.p.cautions.length} caution{result.p.cautions.length > 1 ? "s" : ""}</em>}
          </span>
        )}
        {result?.kind === "median" && <span className="try-range">Median asking price for similar listings in {district}</span>}
        <span className="try-scan" aria-hidden="true" />
        <div className="try-water" aria-hidden="true">
          <svg className="try-wave" viewBox="0 0 400 20" preserveAspectRatio="none"><path d="M0 10 Q25 2 50 10 T100 10 T150 10 T200 10 T250 10 T300 10 T350 10 T400 10 V20 H0Z" /></svg>
          {value != null && <Krathong key={Math.round(value / 10)} />}
        </div>
        <Link href={ctaHref} className="n-btn n-btn-primary">Price a real listing <span aria-hidden="true">→</span></Link>
        <span className="try-note">A quick sketch: a 1-bath condo in the middle of the district. The full app takes the exact pin, amenities and description.</span>
      </div>
    </div>
  );
}
