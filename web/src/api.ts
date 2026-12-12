// Typed client for the Python API in src/api.py and src/serve.py.

export interface PerformanceRow {
  model: string;
  rows: string;
  n: number;
  rmse_log: number;
  mae_baht: number;
  rmse_baht: number;
  median_abs_pct_error: number;
}

export interface CiRow {
  rows: string;
  metric: "mae_model" | "mae_baseline" | "improvement_baht" | "improvement_pct";
  estimate: number;
  ci_low: number;
  ci_high: number;
}

export interface DriftRow {
  segment: string;
  n: number;
  model_rmse_log: number;
  model_mae_baht: number;
  baseline_mae_baht: number;
  improvement_pct: number;
  range_80_coverage: number;
}

export interface Metadata {
  model: { name: string; sha256: string; training_snapshot: string; status: string; status_note: string };
  deployment_bar: { mae_baht: number; min_improvement: number };
  interval_coverage: number;
  high_price_threshold: number;
  high_error_room_types: string[];
  high_error_neighbourhoods: string[];
  room_types: string[];
  neighbourhoods: string[];
  property_types: string[];
  all_property_types: string[];
  amenities: string[];
  bounds: { lat: [number, number]; lon: [number, number] };
  decision_reasons: Record<string, string>;
  override_thresholds: { size: number; warn: number; alert: number };
  performance: { test_metrics?: PerformanceRow[]; test_ci?: CiRow[]; drift?: DriftRow[] };
}

export interface Prediction {
  model: string;
  model_sha256: string;
  suggested_price_thb: number;
  range_thb: [number, number];
  range_coverage: number;
  cautions: string[];
}

export interface Comparable {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  neighbourhood: string;
  property_type: string;
  accommodates: number;
  bedrooms: number | null;
  price: number;
  distance_km: number;
}

export interface Decision {
  timestamp: string;
  model_sha256: string;
  neighbourhood: string;
  room_type: string;
  property_type: string;
  accommodates: string | number;
  bedrooms: string | number;
  suggested_price: number;
  range_low: number;
  range_high: number;
  n_cautions: number;
  final_price: number;
  adjustment_pct: number;
  reason: string;
  note: string;
}

export interface DecisionSummary {
  count: number;
  accepted_share: number | null;
  median_abs_adjustment: number | null;
  large_override_share: number | null;
  override_status: "ok" | "warn" | "alert" | "no data";
  thresholds: { size: number; warn: number; alert: number };
  reasons?: Record<string, number>;
}

export class ApiError extends Error {
  constructor(public status: number, public errors: string[]) {
    super(errors.join("; "));
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new ApiError(0, ["Can't reach the pricing service. Is `python -m src.serve` running?"]);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.errors ?? [`Request failed (${res.status})`]);
  return body as T;
}

export const api = {
  metadata: () => request<Metadata>("/api/metadata"),
  predict: (listing: Record<string, unknown>) =>
    request<Prediction>("/api/predict", { method: "POST", body: JSON.stringify(listing) }),
  // The server prices a list of listings in one call (used for the what-if levers).
  predictBatch: (listings: Record<string, unknown>[]) =>
    request<{ predictions: Omit<Prediction, "model" | "model_sha256">[] }>(
      "/api/predict", { method: "POST", body: JSON.stringify(listings) }),
  locate: (lat: number, lon: number) =>
    request<{ neighbourhood: string; nearest_listing_km: number }>(`/api/locate?lat=${lat}&lon=${lon}`),
  comparables: (lat: number, lon: number, roomType: string, accommodates: number) =>
    request<{ comparables: Comparable[] }>(
      `/api/comparables?lat=${lat}&lon=${lon}&room_type=${encodeURIComponent(roomType)}&accommodates=${accommodates}`,
    ),
  recordDecision: (decision: Record<string, unknown>) =>
    request<Decision>("/api/decisions", { method: "POST", body: JSON.stringify(decision) }),
  decisions: () => request<{ summary: DecisionSummary; decisions: Decision[] }>("/api/decisions"),
};
