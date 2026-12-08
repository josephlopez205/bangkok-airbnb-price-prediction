"""Custom transformers and feature-engineering helpers for the Part D pipeline."""

import ast
import re

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.cluster import KMeans
from sklearn.metrics.pairwise import rbf_kernel
from sklearn.neighbors import BallTree

EARTH_RADIUS_KM = 6371.0

_BATH_RE = re.compile(r"(\d+(?:\.\d+)?)")


def _parse_bathrooms(text) -> float:
    """'1.5 baths' -> 1.5, 'Half-bath' -> 0.5, missing/unparseable -> NaN."""
    if not isinstance(text, str):
        return np.nan
    m = _BATH_RE.search(text)
    if m:
        return float(m.group(1))
    if "half" in text.lower():
        return 0.5
    return np.nan


def fillna_empty_string(s: pd.Series) -> pd.Series:
    """Picklable replacement for `lambda s: s.fillna("")`, for text columns."""
    return s.fillna("")


def split_amenities(s: str) -> list[str]:
    """Picklable tokenizer for the "|"-joined `amenities_list` column."""
    return s.split("|") if s else []


def _parse_amenities(s) -> list[str]:
    try:
        items = ast.literal_eval(s)
        return [str(x) for x in items]
    except (ValueError, SyntaxError, TypeError):
        return []


class EngineerFeatures(BaseEstimator, TransformerMixin):
    """Derives listing-level features that are not present as raw columns.

    Stateless (deterministic parsing/geometry only; no statistics are learned
    from the data it is fit on), so it is safe to fit on any subset without
    leaking train-only information.

    Adds: `bathrooms_parsed`, `bedrooms_per_guest`, `host_tenure_days`,
    `dist_nearest_station_km`, `amenity_count`, `amenities_list` (joined with
    "|", for a downstream CountVectorizer).
    """

    def __init__(self, stations: pd.DataFrame):
        self.stations = stations

    def fit(self, X, y=None):
        station_rad = np.radians(self.stations[["latitude", "longitude"]].to_numpy())
        self._tree = BallTree(station_rad, metric="haversine")
        self._input_cols = list(X.columns)
        return self

    def transform(self, X):
        X = X.copy()

        X["bathrooms_parsed"] = X["bathrooms_text"].apply(_parse_bathrooms)

        X["bedrooms_per_guest"] = X["bedrooms"] / X["accommodates"].replace(0, np.nan)

        X["host_tenure_days"] = (
            X["hosts_time_as_host_years"].fillna(0) * 365.25
            + X["hosts_time_as_host_months"].fillna(0) * 30.44
        )

        listing_rad = np.radians(X[["latitude", "longitude"]].to_numpy())
        dist_rad, _ = self._tree.query(listing_rad, k=1)
        X["dist_nearest_station_km"] = dist_rad[:, 0] * EARTH_RADIUS_KM

        amenity_lists = X["amenities"].apply(_parse_amenities)
        X["amenity_count"] = amenity_lists.apply(len)
        X["amenities_list"] = amenity_lists.apply(lambda lst: "|".join(lst))

        return X

    def get_feature_names_out(self, input_features=None):
        cols = list(input_features) if input_features is not None else list(self._input_cols)
        return np.asarray(cols + [
            "bathrooms_parsed", "bedrooms_per_guest", "host_tenure_days",
            "dist_nearest_station_km", "amenity_count", "amenities_list",
        ])


class ClusterSimilarity(BaseEstimator, TransformerMixin):
    """RBF-kernel similarity of each (lat, lon) to `n_clusters` k-means centres.

    Learned entirely from the training data's geography: `fit` places the
    cluster centres, `transform` returns, for every row, how close it is
    (as a Gaussian kernel of great-circle-ish Euclidean distance in degrees)
    to each centre -- a smooth, low-dimensional stand-in for raw lat/lon that
    lets a linear model pick up non-linear, regional price effects.
    """

    def __init__(self, n_clusters: int = 15, gamma: float = 1.0, random_state: int | None = None):
        self.n_clusters = n_clusters
        self.gamma = gamma
        self.random_state = random_state

    def fit(self, X, y=None, sample_weight=None):
        self.kmeans_ = KMeans(self.n_clusters, random_state=self.random_state)
        self.kmeans_.fit(X, sample_weight=sample_weight)
        return self

    def transform(self, X):
        return rbf_kernel(X, self.kmeans_.cluster_centers_, gamma=self.gamma)

    def get_feature_names_out(self, names=None):
        return [f"geo_cluster_{i}_similarity" for i in range(self.n_clusters)]
