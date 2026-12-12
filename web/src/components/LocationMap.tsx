import L from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { Comparable } from "../api";
import { TIERS, tierOf } from "../cityData";
import { baht } from "../format";

// The new listing: a glowing mango pin with a pulsing ring (CSS in styles.css).
const PIN = L.divIcon({ className: "pin", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 11] });

const BANGKOK: [number, number] = [13.7466, 100.5393];

interface Props {
  position: [number, number] | null;
  comparables: Comparable[];
  onPick: (lat: number, lon: number) => void;
}

function ClickToPick({ onPick }: { onPick: Props["onPick"] }) {
  useMapEvents({ click: (e) => onPick(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5))) });
  return null;
}

function FitView({ position, comparables }: Pick<Props, "position" | "comparables">) {
  const map = useMap();
  useEffect(() => {
    if (!position) return;
    if (comparables.length) {
      const pts: [number, number][] = [position, ...comparables.map((c) => [c.latitude, c.longitude] as [number, number])];
      map.fitBounds(pts, { padding: [36, 36], maxZoom: 16 });
    } else if (map.getZoom() < 14) {
      map.setView(position, 14);
    } else {
      map.panTo(position);
    }
  }, [map, position, comparables]);
  return null;
}

export default function LocationMap({ position, comparables, onPick }: Props) {
  return (
    <div className="map-wrap">
      <MapContainer center={position ?? BANGKOK} zoom={position ? 14 : 12} scrollWheelZoom className="map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="tiles-night"
          maxZoom={19}
        />
        <ClickToPick onPick={onPick} />
        <FitView position={position} comparables={comparables} />
        {comparables.map((c) => (
          <CircleMarker key={c.id} center={[c.latitude, c.longitude]} radius={7}
                        pathOptions={{ color: "#14112f", weight: 2, fillColor: TIERS[tierOf(c.price)].color, fillOpacity: 0.95 }}>
            <Tooltip direction="top" offset={[0, -6]}>
              <strong>{baht(c.price)}</strong> · {c.accommodates} guests · {c.distance_km} km
            </Tooltip>
          </CircleMarker>
        ))}
        {position && (
          <Marker position={position} icon={PIN} keyboard={false}>
            <Tooltip direction="top" offset={[0, -14]} permanent>New listing</Tooltip>
          </Marker>
        )}
      </MapContainer>
      {!position && <div className="map-hint">Click the map to place the listing</div>}
    </div>
  );
}
