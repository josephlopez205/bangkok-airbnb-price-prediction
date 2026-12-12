import type { Comparable } from "../api";
import { baht } from "../format";

export default function ComparablesTable({ comparables }: { comparables: Comparable[] }) {
  if (!comparables.length) return null;
  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th>Listing</th>
            <th className="num">Guests</th>
            <th className="num">Bedrooms</th>
            <th className="num">Distance</th>
            <th className="num">Price / night</th>
          </tr>
        </thead>
        <tbody>
          {comparables.map((c) => (
            <tr key={c.id}>
              <td>
                <a className="comp-name" href={`https://www.airbnb.com/rooms/${c.id}`} target="_blank" rel="noreferrer">
                  {c.name || "Untitled listing"}
                </a>
                <div className="muted small">{c.property_type} · {c.neighbourhood}</div>
              </td>
              <td className="num">{c.accommodates}</td>
              <td className="num">{c.bedrooms ?? "–"}</td>
              <td className="num">{c.distance_km < 1 ? `${Math.round(c.distance_km * 1000)} m` : `${c.distance_km} km`}</td>
              <td className="num strong">{baht(c.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
