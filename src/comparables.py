"""Nearby comparable listings and district lookup for the web app, from the training data.

This mirrors the analyst's current method (look at a few nearby listings), shown next to the
model's suggestion so the analyst can sanity-check it.
"""

from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd

from src.features import EARTH_RADIUS_KM, _parse_amenities

PROJECT_ROOT = Path(__file__).resolve().parents[1]
TRAIN_PATH = PROJECT_ROOT / "data" / "processed" / "train.parquet"
# Slim copy of the columns below, written by `py -m src.serving_data`; used where the full
# training file is absent (the deployed Docker image).
SERVING_PATH = PROJECT_ROOT / "data" / "serving" / "listings.parquet"

COLUMNS = ["id", "name", "latitude", "longitude", "neighbourhood_cleansed", "room_type",
           "property_type", "accommodates", "bedrooms", "price", "amenities"]


def listings_path() -> Path:
    """The full training split when it is present, otherwise the slim serving copy."""
    return TRAIN_PATH if TRAIN_PATH.exists() else SERVING_PATH


class ListingIndex:
    def __init__(self, path: Path | None = None):
        path = path or listings_path()
        df = pd.read_parquet(path, columns=COLUMNS)
        self.df = df.drop(columns="amenities").reset_index(drop=True)
        self._lat = np.radians(self.df["latitude"].to_numpy())
        self._lon = np.radians(self.df["longitude"].to_numpy())

        amenity_counts = Counter(a for lst in df["amenities"].apply(_parse_amenities) for a in lst)
        self.top_amenities = [a for a, _ in amenity_counts.most_common(40)]
        self.top_property_types = df["property_type"].value_counts().head(25).index.tolist()

    def _distances_km(self, lat: float, lon: float) -> np.ndarray:
        lat, lon = np.radians(lat), np.radians(lon)
        a = (np.sin((self._lat - lat) / 2) ** 2
             + np.cos(lat) * np.cos(self._lat) * np.sin((self._lon - lon) / 2) ** 2)
        return 2 * EARTH_RADIUS_KM * np.arcsin(np.sqrt(a))

    def locate(self, lat: float, lon: float, k: int = 15) -> dict:
        """District suggested for a point: the most common district among the k nearest listings."""
        dist = self._distances_km(lat, lon)
        nearest = np.argsort(dist)[:k]
        district = self.df["neighbourhood_cleansed"].iloc[nearest].mode().iloc[0]
        return {"neighbourhood": district, "nearest_listing_km": float(dist[nearest[0]])}

    def comparables(self, lat: float, lon: float, room_type: str, accommodates: int | None,
                    k: int = 8) -> list[dict]:
        """The k nearest listings of the same room type, preferring a similar guest count."""
        dist = self._distances_km(lat, lon)
        same_room = (self.df["room_type"] == room_type).to_numpy()
        mask = same_room
        if accommodates is not None:
            similar = same_room & (np.abs(self.df["accommodates"].to_numpy() - accommodates) <= 1)
            # Only insist on a similar size if that still leaves comparables reasonably close.
            if similar.sum() >= k and np.sort(dist[similar])[k - 1] <= 3.0:
                mask = similar
        candidates = np.flatnonzero(mask)
        nearest = candidates[np.argsort(dist[candidates])[:k]]

        rows = self.df.iloc[nearest]
        return [{
            "id": str(r.id),
            "name": r.name if isinstance(r.name, str) else "",
            "latitude": float(r.latitude),
            "longitude": float(r.longitude),
            "neighbourhood": r.neighbourhood_cleansed,
            "property_type": r.property_type,
            "accommodates": int(r.accommodates),
            "bedrooms": None if pd.isna(r.bedrooms) else float(r.bedrooms),
            "price": float(r.price),
            "distance_km": round(float(d), 2),
        } for r, d in zip(rows.itertuples(index=False), dist[nearest])]
