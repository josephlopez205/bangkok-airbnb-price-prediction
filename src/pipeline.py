"""Shared factory for the Part D preprocessing pipeline, reused unchanged in Part E onward."""

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, OrdinalEncoder, StandardScaler

from src.features import ClusterSimilarity, EngineerFeatures, fillna_empty_string, split_amenities

NUM_SKEWED = ["minimum_nights", "maximum_nights", "dist_nearest_station_km",
              "amenity_count", "host_tenure_days"]
NUM_STD = ["accommodates", "bedrooms", "beds", "bathrooms_parsed", "bedrooms_per_guest",
           "host_listings_count", "calculated_host_listings_count",
           "calculated_host_listings_count_entire_homes",
           "calculated_host_listings_count_private_rooms",
           "calculated_host_listings_count_shared_rooms"]
CAT_COLS = ["room_type", "property_type", "neighbourhood_cleansed"]
BOOL_COLS = ["host_is_superhost", "host_identity_verified", "host_has_profile_pic"]
GEO_COLS = ["latitude", "longitude"]
TEXT_COL = "description"
AMENITIES_COL = "amenities_list"

# Raw columns an input DataFrame must have (after the leakage/missingness audit in Part D).
PIPELINE_INPUT_COLUMNS = [
    "description", "host_is_superhost", "host_listings_count", "host_has_profile_pic",
    "host_identity_verified", "neighbourhood_cleansed", "latitude", "longitude",
    "property_type", "room_type", "accommodates", "bedrooms", "beds", "minimum_nights",
    "maximum_nights", "calculated_host_listings_count",
    "calculated_host_listings_count_entire_homes", "calculated_host_listings_count_private_rooms",
    "calculated_host_listings_count_shared_rooms",
    # consumed by EngineerFeatures:
    "bathrooms_text", "amenities", "hosts_time_as_host_years", "hosts_time_as_host_months",
]


def build_preprocessing_pipeline(
    stations: pd.DataFrame,
    n_geo_clusters: int = 15,
    geo_gamma: float = 1.0,
    min_category_frequency: float = 0.01,
    random_state: int = 42,
) -> Pipeline:
    """The Part D pipeline: engineer features, then impute/encode/scale/vectorise.

    Parameters exposed here (`n_geo_clusters`, `geo_gamma`, `min_category_frequency`) are the
    preprocessing choices Part E tunes alongside the model's own hyperparameters.
    """
    skewed_pipe = Pipeline([
        ("impute", SimpleImputer(strategy="median")),
        ("log1p", FunctionTransformer(np.log1p, feature_names_out="one-to-one")),
        ("scale", StandardScaler()),
    ])

    std_pipe = Pipeline([
        ("impute", SimpleImputer(strategy="median", add_indicator=True)),
        ("scale", StandardScaler()),
    ])

    cat_pipe = Pipeline([
        ("impute", SimpleImputer(strategy="constant", fill_value="missing")),
        ("onehot", OneHotEncoder(handle_unknown="infrequent_if_exist",
                                  min_frequency=min_category_frequency)),
    ])

    bool_pipe = Pipeline([
        ("impute", SimpleImputer(strategy="most_frequent")),
        ("ordinal", OrdinalEncoder(categories=[["f", "t"]] * len(BOOL_COLS))),
    ])

    geo_pipe = ClusterSimilarity(n_clusters=n_geo_clusters, gamma=geo_gamma,
                                  random_state=random_state)

    text_pipe = Pipeline([
        ("fillna", FunctionTransformer(fillna_empty_string, feature_names_out="one-to-one")),
        ("tfidf", TfidfVectorizer(max_features=150, stop_words="english", min_df=5)),
    ])

    amenities_pipe = Pipeline([
        ("fillna", FunctionTransformer(fillna_empty_string, feature_names_out="one-to-one")),
        ("bow", CountVectorizer(tokenizer=split_amenities, token_pattern=None,
                                 binary=True, max_features=40)),
    ])

    preprocessor = ColumnTransformer([
        ("num_skewed", skewed_pipe, NUM_SKEWED),
        ("num_std", std_pipe, NUM_STD),
        ("cat", cat_pipe, CAT_COLS),
        ("bool", bool_pipe, BOOL_COLS),
        ("geo", geo_pipe, GEO_COLS),
        ("text", text_pipe, TEXT_COL),
        ("amenities", amenities_pipe, AMENITIES_COL),
    ], remainder="drop", verbose_feature_names_out=True, sparse_threshold=0)

    return Pipeline([
        ("engineer", EngineerFeatures(stations)),
        ("preprocess", preprocessor),
    ])
