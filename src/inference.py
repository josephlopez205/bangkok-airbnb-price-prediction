"""Input validation and prediction for the frozen price model (Part G).

`PricePredictor` loads `models/candidate_model.joblib` together with
`models/serving_metadata.json` (written by notebooks/07_deployment.ipynb from training data
only), validates raw listing dicts, and returns a suggested nightly price with a range and any
cautions from the Part F error analysis.
"""

import hashlib
import json
import math
from dataclasses import dataclass, field
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from src.pipeline import PIPELINE_INPUT_COLUMNS

PROJECT_ROOT = Path(__file__).resolve().parents[1]
MODELS_DIR = PROJECT_ROOT / "models"
MODEL_PATH = MODELS_DIR / "candidate_model.joblib"
METADATA_PATH = MODELS_DIR / "serving_metadata.json"

# Rough bounding box of Bangkok and its immediate suburbs. The training data spans
# lat 13.60-13.95, lon 100.33-100.88; the box adds a margin around that.
LAT_RANGE = (13.45, 14.10)
LON_RANGE = (100.20, 101.00)

BOOL_FIELDS = ["host_is_superhost", "host_has_profile_pic", "host_identity_verified"]
TEXT_FIELDS = ["description", "bathrooms_text"]
# field -> (minimum, maximum, integer only)
NUMERIC_RULES = {
    "accommodates": (1, 16, True),
    "bedrooms": (0, 50, False),
    "beds": (0, 60, False),
    "minimum_nights": (1, 1125, True),
    "maximum_nights": (1, None, True),
    "host_listings_count": (0, None, True),
    "calculated_host_listings_count": (0, None, True),
    "calculated_host_listings_count_entire_homes": (0, None, True),
    "calculated_host_listings_count_private_rooms": (0, None, True),
    "calculated_host_listings_count_shared_rooms": (0, None, True),
    "hosts_time_as_host_years": (0, 30, True),
    "hosts_time_as_host_months": (0, 11, True),
    "latitude": (*LAT_RANGE, False),
    "longitude": (*LON_RANGE, False),
}
# Needed for a meaningful price; everything else may be null and is imputed by the pipeline.
REQUIRED = ["latitude", "longitude", "neighbourhood_cleansed", "room_type", "property_type",
            "accommodates"]
# A brand-new host has no history, so these default to a first listing if not supplied.
NEW_HOST_DEFAULTS = {
    "host_listings_count": 1, "calculated_host_listings_count": 1,
    "calculated_host_listings_count_entire_homes": 0,
    "calculated_host_listings_count_private_rooms": 0,
    "calculated_host_listings_count_shared_rooms": 0,
    "hosts_time_as_host_years": 0, "hosts_time_as_host_months": 0,
}


class ValidationError(ValueError):
    def __init__(self, errors: list[str]):
        super().__init__("; ".join(errors))
        self.errors = errors


@dataclass
class Prediction:
    suggested_price_thb: float
    range_thb: tuple[float, float]
    range_coverage: float
    cautions: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {"suggested_price_thb": self.suggested_price_thb,
                "range_thb": list(self.range_thb),
                "range_coverage": self.range_coverage,
                "cautions": self.cautions}


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _is_number(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def validate_listing(raw: dict, metadata: dict) -> tuple[dict, list[str]]:
    """Check one listing and convert it to the raw-column format the pipeline expects.

    Returns (clean_row, warnings). Raises ValidationError listing *every* problem at once, so
    a caller can fix a request in one round trip.
    """
    if not isinstance(raw, dict):
        raise ValidationError(["each listing must be a JSON object"])

    errors, warnings = [], []
    unknown = sorted(set(raw) - set(PIPELINE_INPUT_COLUMNS))
    if unknown:
        errors.append(f"unknown fields: {unknown}")
    for name in REQUIRED:
        if raw.get(name) is None:
            errors.append(f"{name} is required")

    row = {**NEW_HOST_DEFAULTS, **{k: v for k, v in raw.items() if v is not None}}

    for name, (lo, hi, integer) in NUMERIC_RULES.items():
        v = row.get(name)
        if v is None:
            continue
        if not _is_number(v):
            errors.append(f"{name} must be a number, got {v!r}")
        elif integer and float(v) != int(v):
            errors.append(f"{name} must be a whole number, got {v!r}")
        elif v < lo or (hi is not None and v > hi):
            errors.append(f"{name}={v} is outside the allowed range [{lo}, {hi if hi is not None else 'inf'}]")

    if _is_number(row.get("minimum_nights")) and _is_number(row.get("maximum_nights")) \
            and row["minimum_nights"] > row["maximum_nights"]:
        errors.append("minimum_nights cannot be greater than maximum_nights")
    if _is_number(row.get("bedrooms")) and _is_number(row.get("accommodates")) \
            and row["bedrooms"] > row["accommodates"]:
        warnings.append("more bedrooms than guests; please check the listing details")

    for name in BOOL_FIELDS:
        v = row.get(name)
        if v is None:
            continue
        if v in (True, "t", "true"):
            row[name] = "t"
        elif v in (False, "f", "false"):
            row[name] = "f"
        else:
            errors.append(f"{name} must be true/false, got {v!r}")

    for name in TEXT_FIELDS:
        if name in row and not isinstance(row[name], str):
            errors.append(f"{name} must be a string")

    amenities = row.get("amenities")
    if amenities is None:
        warnings.append("no amenities given; the price will likely be under-estimated")
    elif isinstance(amenities, list) and all(isinstance(a, str) for a in amenities):
        row["amenities"] = json.dumps(amenities, ensure_ascii=False)
    else:
        errors.append("amenities must be a list of strings")

    if row.get("room_type") is not None and row["room_type"] not in metadata["room_types"]:
        errors.append(f"room_type must be one of {metadata['room_types']}")
    if row.get("neighbourhood_cleansed") is not None \
            and row["neighbourhood_cleansed"] not in metadata["neighbourhoods"]:
        errors.append("neighbourhood_cleansed is not a Bangkok district known to the model "
                      "(see serving_metadata.json for the list)")
    if row.get("property_type") is not None and not isinstance(row["property_type"], str):
        errors.append("property_type must be a string")
    elif row.get("property_type") is not None and row["property_type"] not in metadata["property_types"]:
        warnings.append(f"property_type {row['property_type']!r} was not seen in training; "
                        "it is treated as a rare category")

    if errors:
        raise ValidationError(errors)
    return {c: row.get(c) for c in PIPELINE_INPUT_COLUMNS}, warnings


class PricePredictor:
    def __init__(self, model_path: Path = MODEL_PATH, metadata_path: Path = METADATA_PATH):
        self.metadata = json.loads(Path(metadata_path).read_text(encoding="utf-8"))
        actual = _sha256(Path(model_path))
        if actual != self.metadata["model_sha256"]:
            raise RuntimeError(
                f"{model_path.name} does not match the frozen model recorded in "
                f"{Path(metadata_path).name} ({actual[:12]}... vs "
                f"{self.metadata['model_sha256'][:12]}...). Refusing to serve an unvalidated model.")
        self.model = joblib.load(model_path)
        self.model_name = self.metadata["model_name"]
        self.model_sha256 = actual

    def _range_and_cautions(self, price: float, row: dict) -> tuple[tuple[float, float], list[str]]:
        bands = self.metadata["interval_by_predicted_price"]
        band = next(b for b in bands if price <= b["upper"]) if price <= bands[-1]["upper"] else bands[-1]
        lo = price * math.exp(band["log_residual_lo"])
        hi = price * math.exp(band["log_residual_hi"])

        cautions = []
        if row["room_type"] in self.metadata["high_error_room_types"]:
            cautions.append(f"{row['room_type']} listings had much higher error in validation; "
                            "check against comparable listings before using this price")
        if price > self.metadata["high_price_threshold"]:
            cautions.append("above the top training price quintile, where the model tended to "
                            "under-price; treat this as a lower bound")
        if row["neighbourhood_cleansed"] in self.metadata["high_error_neighbourhoods"]:
            cautions.append(f"{row['neighbourhood_cleansed']} had higher-than-average error "
                            "in validation")
        return (round(lo, -1), round(hi, -1)), cautions

    def predict(self, listings: list[dict]) -> list[Prediction]:
        """Validate and price a batch. Raises ValidationError naming the failing listing(s)."""
        rows, all_warnings, errors = [], [], []
        for i, raw in enumerate(listings):
            try:
                row, warnings = validate_listing(raw, self.metadata)
                rows.append(row)
                all_warnings.append(warnings)
            except ValidationError as e:
                errors.extend(f"listing {i}: {msg}" for msg in e.errors)
        if errors:
            raise ValidationError(errors)

        X = pd.DataFrame(rows, columns=PIPELINE_INPUT_COLUMNS)
        # The pipeline's imputers treat NaN as missing, not None, so convert every gap.
        string_cols = ["description", "bathrooms_text", "amenities", "neighbourhood_cleansed",
                       "property_type", "room_type", *BOOL_FIELDS]
        for c in X.columns:
            if c in string_cols:
                X[c] = X[c].astype(object).where(X[c].notna(), np.nan)
            else:
                X[c] = pd.to_numeric(X[c], errors="coerce")
        prices = self.model.predict(X)

        out = []
        for price, row, warnings in zip(prices, rows, all_warnings):
            price = float(np.clip(price, 1, None))
            price_range, cautions = self._range_and_cautions(price, row)
            out.append(Prediction(round(price, -1), price_range,
                                  self.metadata["interval_coverage"], warnings + cautions))
        return out
