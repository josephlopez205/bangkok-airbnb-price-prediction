"""Drift measures used by the Part G drift exercise and the monitoring plan."""

import numpy as np
import pandas as pd

PSI_MODERATE = 0.10
PSI_MAJOR = 0.25


def psi_numeric(reference, current, n_bins: int = 10) -> float:
    """Population Stability Index of `current` against `reference`, on reference deciles.
    Missing values get their own bin, so a change in missingness also counts as drift."""
    ref = pd.Series(reference, dtype=float)
    cur = pd.Series(current, dtype=float)
    edges = np.unique(np.nanquantile(ref, np.linspace(0, 1, n_bins + 1)))
    edges[0], edges[-1] = -np.inf, np.inf

    def shares(s):
        binned = pd.cut(s, edges, include_lowest=True).cat.add_categories("missing").fillna("missing")
        return binned.value_counts(normalize=True, sort=False)

    return _psi(shares(ref), shares(cur))


def psi_categorical(reference, current, top_n: int = 20) -> float:
    """PSI over the reference's `top_n` most common categories, with the rest pooled as 'other'."""
    ref = pd.Series(reference).astype("string").fillna("missing")
    cur = pd.Series(current).astype("string").fillna("missing")
    keep = set(ref.value_counts().head(top_n).index)
    ref = ref.where(ref.isin(keep), "other")
    cur = cur.where(cur.isin(keep), "other")
    return _psi(ref.value_counts(normalize=True), cur.value_counts(normalize=True))


def _psi(ref_shares: pd.Series, cur_shares: pd.Series, eps: float = 1e-4) -> float:
    idx = ref_shares.index.union(cur_shares.index)
    r = ref_shares.reindex(idx, fill_value=0).to_numpy(dtype=float) + eps
    c = cur_shares.reindex(idx, fill_value=0).to_numpy(dtype=float) + eps
    return float(np.sum((c - r) * np.log(c / r)))


def drift_table(reference: pd.DataFrame, current: pd.DataFrame, numeric_cols, categorical_cols) -> pd.DataFrame:
    rows = []
    for c in numeric_cols:
        rows.append({"feature": c, "kind": "numeric", "psi": psi_numeric(reference[c], current[c]),
                     "reference_median": reference[c].median(), "current_median": current[c].median()})
    for c in categorical_cols:
        rows.append({"feature": c, "kind": "categorical",
                     "psi": psi_categorical(reference[c], current[c])})
    out = pd.DataFrame(rows)
    out["status"] = pd.cut(out["psi"], [-np.inf, PSI_MODERATE, PSI_MAJOR, np.inf],
                           labels=["stable", "moderate", "major"])
    return out.sort_values("psi", ascending=False).reset_index(drop=True)
