"""JSON API behind the Talat web app (served by src/serve.py under /api/)."""

import csv
import json
import math
import os
import threading
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from src.comparables import ListingIndex
from src.inference import LAT_RANGE, LON_RANGE, PricePredictor

PROJECT_ROOT = Path(__file__).resolve().parents[1]
REPORTS_DIR = PROJECT_ROOT / "reports"
# Overridable so a container can log somewhere writable (the Docker image uses /tmp).
DECISIONS_PATH = Path(os.environ.get("TALAT_DECISIONS_PATH") or PROJECT_ROOT / "logs" / "decisions.csv")

# The deployment bar fixed in Part A (notebooks/01_business_framing.ipynb).
DEPLOY_MAE_BAHT = 250
DEPLOY_MIN_IMPROVEMENT = 0.15
# Analyst-override thresholds from reports/monitoring_plan.md.
OVERRIDE_WARN, OVERRIDE_ALERT, OVERRIDE_SIZE = 0.40, 0.60, 0.20

DECISION_REASONS = {
    "accepted": "Accepted as suggested",
    "feature_not_captured": "Feature or view the model can't see",
    "location": "Location knowledge",
    "host_strategy": "Host's pricing strategy",
    "comparables": "Nearby comparables disagree",
    "other": "Other",
}
DECISION_FIELDS = ["timestamp", "model_sha256", "neighbourhood", "room_type", "property_type",
                   "accommodates", "bedrooms", "suggested_price", "range_low", "range_high",
                   "n_cautions", "final_price", "adjustment_pct", "reason", "note"]


class ApiError(Exception):
    def __init__(self, status: int, errors: list[str]):
        super().__init__("; ".join(errors))
        self.status, self.errors = status, errors


def _float_param(query: dict, name: str, lo=None, hi=None, required=True):
    raw = query.get(name, [None])[0]
    if raw is None or raw == "":
        if required:
            raise ApiError(400, [f"{name} is required"])
        return None
    try:
        v = float(raw)
    except ValueError:
        raise ApiError(400, [f"{name} must be a number"]) from None
    if not math.isfinite(v) or (lo is not None and v < lo) or (hi is not None and v > hi):
        raise ApiError(400, [f"{name} is out of range"])
    return v


def _records(df: pd.DataFrame) -> list[dict]:
    return json.loads(df.to_json(orient="records"))


class RateDeskApi:
    def __init__(self, predictor: PricePredictor, decisions_path: Path = DECISIONS_PATH):
        self.predictor = predictor
        self.index = ListingIndex()
        self.decisions_path = decisions_path
        self._lock = threading.Lock()
        self._metadata = self._build_metadata()

    # ---- metadata -------------------------------------------------------------------------
    def _build_metadata(self) -> dict:
        meta = self.predictor.metadata
        performance = {}
        metrics_path = REPORTS_DIR / "test_metrics.csv"
        ci_path = REPORTS_DIR / "test_bootstrap_ci.csv"
        drift_path = REPORTS_DIR / "drift_errors.csv"
        if metrics_path.exists():
            performance["test_metrics"] = _records(pd.read_csv(metrics_path))
        if ci_path.exists():
            ci = pd.read_csv(ci_path)
            ci.columns = ["rows", "metric", "estimate", "ci_low", "ci_high"]
            performance["test_ci"] = _records(ci)
        if drift_path.exists():
            performance["drift"] = _records(pd.read_csv(drift_path))
        return {
            "model": {"name": meta["model_name"], "sha256": meta["model_sha256"],
                      "training_snapshot": meta["training_snapshot"],
                      "status": "pilot",
                      "status_note": "The model missed the accuracy bar set before modelling, "
                                     "so every price is reviewed by an analyst."},
            "deployment_bar": {"mae_baht": DEPLOY_MAE_BAHT, "min_improvement": DEPLOY_MIN_IMPROVEMENT},
            "interval_coverage": meta["interval_coverage"],
            "high_price_threshold": meta["high_price_threshold"],
            "high_error_room_types": meta["high_error_room_types"],
            "high_error_neighbourhoods": meta["high_error_neighbourhoods"],
            "room_types": meta["room_types"],
            "neighbourhoods": meta["neighbourhoods"],
            "property_types": self.index.top_property_types,
            "all_property_types": meta["property_types"],
            "amenities": self.index.top_amenities,
            "bounds": {"lat": list(LAT_RANGE), "lon": list(LON_RANGE)},
            "decision_reasons": DECISION_REASONS,
            "override_thresholds": {"size": OVERRIDE_SIZE, "warn": OVERRIDE_WARN,
                                    "alert": OVERRIDE_ALERT},
            "performance": performance,
        }

    # ---- routing --------------------------------------------------------------------------
    def handle(self, method: str, path: str, query: dict, body) -> tuple[int, dict]:
        from src.serve import handle_request  # local import: serve imports this module

        try:
            if method == "GET" and path == "/api/metadata":
                return 200, self._metadata
            if method == "POST" and path == "/api/predict":
                return handle_request(self.predictor, body)
            if method == "GET" and path == "/api/locate":
                lat = _float_param(query, "lat", *LAT_RANGE)
                lon = _float_param(query, "lon", *LON_RANGE)
                return 200, self.index.locate(lat, lon)
            if method == "GET" and path == "/api/comparables":
                lat = _float_param(query, "lat", *LAT_RANGE)
                lon = _float_param(query, "lon", *LON_RANGE)
                room_type = query.get("room_type", [None])[0]
                if room_type not in self._metadata["room_types"]:
                    raise ApiError(400, ["room_type must be one of " + ", ".join(self._metadata["room_types"])])
                acc = _float_param(query, "accommodates", 1, 16, required=False)
                k = int(_float_param(query, "k", 1, 25, required=False) or 8)
                return 200, {"comparables": self.index.comparables(
                    lat, lon, room_type, None if acc is None else int(acc), k)}
            if method == "POST" and path == "/api/decisions":
                return 201, self._record_decision(body)
            if method == "GET" and path == "/api/decisions":
                return 200, self._read_decisions()
            return 404, {"errors": ["not found"]}
        except ApiError as e:
            return e.status, {"errors": e.errors}

    # ---- pilot decision log ---------------------------------------------------------------
    def _record_decision(self, body) -> dict:
        if not isinstance(body, dict):
            raise ApiError(400, ["body must be a JSON object"])
        errors = []

        def number(name, lo, hi):
            v = body.get(name)
            if not isinstance(v, (int, float)) or isinstance(v, bool) or not math.isfinite(v) \
                    or not lo <= v <= hi:
                errors.append(f"{name} must be a number between {lo:,} and {hi:,}")
                return None
            return float(v)

        suggested = number("suggested_price", 1, 1_000_000)
        final = number("final_price", 1, 1_000_000)
        range_low = number("range_low", 0, 1_000_000)
        range_high = number("range_high", 0, 1_000_000)
        reason = body.get("reason")
        if reason not in DECISION_REASONS:
            errors.append("reason must be one of " + ", ".join(DECISION_REASONS))
        note = body.get("note") or ""
        if not isinstance(note, str) or len(note) > 500:
            errors.append("note must be text of at most 500 characters")
        listing = body.get("listing")
        if not isinstance(listing, dict):
            errors.append("listing must be an object")
            listing = {}
        if errors:
            raise ApiError(422, errors)

        def text(v):
            return str(v)[:120] if v is not None else ""

        row = {
            "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "model_sha256": self.predictor.model_sha256[:12],
            "neighbourhood": text(listing.get("neighbourhood_cleansed")),
            "room_type": text(listing.get("room_type")),
            "property_type": text(listing.get("property_type")),
            "accommodates": text(listing.get("accommodates")),
            "bedrooms": text(listing.get("bedrooms")),
            "suggested_price": suggested,
            "range_low": range_low,
            "range_high": range_high,
            "n_cautions": int(body.get("n_cautions") or 0),
            "final_price": final,
            "adjustment_pct": round(final / suggested - 1, 4),
            "reason": reason,
            "note": note.replace("\n", " ").strip(),
        }
        with self._lock:
            self.decisions_path.parent.mkdir(parents=True, exist_ok=True)
            new_file = not self.decisions_path.exists()
            with open(self.decisions_path, "a", newline="", encoding="utf-8") as f:
                writer = csv.DictWriter(f, fieldnames=DECISION_FIELDS)
                if new_file:
                    writer.writeheader()
                writer.writerow(row)
        return row

    def _read_decisions(self) -> dict:
        with self._lock:
            if not self.decisions_path.exists():
                rows = pd.DataFrame(columns=DECISION_FIELDS)
            else:
                rows = pd.read_csv(self.decisions_path, keep_default_na=False)
        n = len(rows)
        summary = {"count": n, "accepted_share": None, "median_abs_adjustment": None,
                   "large_override_share": None, "override_status": "no data",
                   "thresholds": self._metadata["override_thresholds"]}
        if n:
            adj = rows["adjustment_pct"].astype(float).abs()
            large = float((adj > OVERRIDE_SIZE).mean())
            summary.update({
                "accepted_share": float((adj < 0.005).mean()),
                "median_abs_adjustment": float(np.median(adj)),
                "large_override_share": large,
                "override_status": "alert" if large > OVERRIDE_ALERT
                else "warn" if large > OVERRIDE_WARN else "ok",
                "reasons": rows["reason"].value_counts().to_dict(),
            })
        recent = rows.iloc[::-1].head(200)
        return {"summary": summary, "decisions": _records(recent)}
