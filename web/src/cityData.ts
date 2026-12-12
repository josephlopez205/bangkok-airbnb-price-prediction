// The static landing dataset written by `python -m src.landing_data`.
import { useEffect, useState } from "react";

/** lat, lon, asking price (THB), index into room_types, index into districts */
export type CityPoint = [number, number, number, number, number];

export interface DistrictStat {
  name: string;
  count: number;
  median: number;
  lat: number;
  lon: number;
  by_room: Record<string, { median: number; count: number }>;
}

export interface CityData {
  source: string;
  stats: {
    listings: number;
    median_price: number;
    p90_price: number;
    p99_price: number;
    max_price: number;
    room_types: Record<string, number>;
  };
  room_types: string[];
  districts: string[];
  district_stats: DistrictStat[];
  points: CityPoint[];
  /** Per district (same order as `districts`): rings of [lat, lon]. */
  boundaries: [number, number][][][];
  lines: { line: string; segments: [number, number][][] }[];
  hist: { edges: number[]; counts: number[] };
}

let cache: Promise<CityData | null> | null = null;

function load(): Promise<CityData | null> {
  cache ??= fetch("/landing/city.json")
    .then((r) => (r.ok ? (r.json() as Promise<CityData>) : null))
    .catch(() => null);
  return cache;
}

/** Null while loading or if the file is missing; the visuals degrade to an empty night sky. */
export function useCityData(): CityData | null {
  const [data, setData] = useState<CityData | null>(null);
  useEffect(() => {
    let live = true;
    load().then((d) => live && setData(d));
    return () => { live = false; };
  }, []);
  return data;
}

// Price tiers shared by the map, the skyline and their legends (THB per night).
export const TIERS = [
  { max: 900, color: "#5aa9d6", label: "under ฿900" },
  { max: 1600, color: "#35c2b9", label: "฿900–1.6k" },
  { max: 3000, color: "#f4b54a", label: "฿1.6k–3k" },
  { max: 8000, color: "#e9774a", label: "฿3k–8k" },
  { max: Infinity, color: "#e2557a", label: "฿8k and up" },
] as const;

export function tierOf(price: number): number {
  return TIERS.findIndex((t) => price < t.max);
}

export function quantile(sorted: number[], q: number): number | null {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export const compactBaht = (n: number) =>
  n >= 1000 ? `฿${(Math.round(n / 100) / 10).toString()}k` : `฿${Math.round(n)}`;
