"""Metrics, the naive baseline and error-analysis helpers shared by Parts E-G."""

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, RegressorMixin


def rmse_log_price(y_true, y_pred) -> float:
    """RMSE on log price (the Part A selection metric). Predictions are floored at 1 THB."""
    y_pred = np.clip(np.asarray(y_pred, dtype=float), 1.0, None)
    return float(np.sqrt(np.mean((np.log(y_true) - np.log(y_pred)) ** 2)))


def regression_metrics(y_true, y_pred) -> dict:
    """The Part A metric set: RMSE(log price) to select, MAE in baht to report, RMSE in baht
    as a secondary diagnostic for large misses on the expensive tail."""
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)
    err = y_pred - y_true
    return {
        "n": len(y_true),
        "rmse_log": rmse_log_price(y_true, y_pred),
        "mae_baht": float(np.mean(np.abs(err))),
        "rmse_baht": float(np.sqrt(np.mean(err ** 2))),
        "median_abs_pct_error": float(np.median(np.abs(err) / y_true)),
    }


class GroupMedianBaseline(BaseEstimator, RegressorMixin):
    """Predicts the training median price for the row's (neighbourhood, room_type);
    falls back to the room_type median, then the global median, for unseen combinations."""

    def fit(self, X, y):
        df = pd.DataFrame({
            "neighbourhood_cleansed": X["neighbourhood_cleansed"].to_numpy(),
            "room_type": X["room_type"].to_numpy(),
            "price": np.asarray(y),
        })
        self.group_median_ = df.groupby(["neighbourhood_cleansed", "room_type"])["price"].median()
        self.room_type_median_ = df.groupby("room_type")["price"].median()
        self.global_median_ = float(np.median(y))
        return self

    def predict(self, X):
        keys = pd.MultiIndex.from_arrays([X["neighbourhood_cleansed"].to_numpy(),
                                          X["room_type"].to_numpy()])
        preds = pd.Series(self.group_median_.reindex(keys).to_numpy())
        fallback = X["room_type"].map(self.room_type_median_).to_numpy()
        preds = preds.fillna(pd.Series(fallback)).fillna(self.global_median_)
        return preds.to_numpy(dtype=float)


def error_breakdown(y_true, y_pred, by: pd.Series, min_count: int = 1) -> pd.DataFrame:
    """Per-group error table. `bias_log` is the mean of log(pred / true): positive means the
    model over-prices that group, negative means it under-prices it."""
    df = pd.DataFrame({
        "group": np.asarray(by),
        "y": np.asarray(y_true, dtype=float),
        "pred": np.clip(np.asarray(y_pred, dtype=float), 1.0, None),
    })
    df["abs_err"] = (df["pred"] - df["y"]).abs()
    df["log_err"] = np.log(df["pred"]) - np.log(df["y"])
    out = df.groupby("group", observed=True).agg(
        n=("y", "size"),
        median_price=("y", "median"),
        mae_baht=("abs_err", "mean"),
        rmse_log=("log_err", lambda e: float(np.sqrt(np.mean(e ** 2)))),
        bias_log=("log_err", "mean"),
        median_abs_pct_error=("abs_err", lambda a: float(np.median(a / df.loc[a.index, "y"]))),
    )
    return out[out["n"] >= min_count]


def host_bootstrap_mae(y_true, pred_model, pred_baseline, hosts, n_boot: int = 2000,
                       random_state: int = 42) -> pd.DataFrame:
    """Cluster bootstrap over hosts: resample hosts with replacement (keeping each host's
    listings together, the same unit as the train/test split) and recompute, per replicate,
    model MAE, baseline MAE, the absolute improvement and the relative improvement."""
    df = pd.DataFrame({
        "host": np.asarray(hosts),
        "err_model": np.abs(np.asarray(pred_model, dtype=float) - np.asarray(y_true, dtype=float)),
        "err_base": np.abs(np.asarray(pred_baseline, dtype=float) - np.asarray(y_true, dtype=float)),
    })
    per_host = df.groupby("host").agg(n=("err_model", "size"),
                                      sum_model=("err_model", "sum"),
                                      sum_base=("err_base", "sum"))
    n = per_host["n"].to_numpy(dtype=float)
    s_model = per_host["sum_model"].to_numpy()
    s_base = per_host["sum_base"].to_numpy()

    rng = np.random.default_rng(random_state)
    n_hosts = len(per_host)
    # How many times each host is drawn in each replicate (equivalent to sampling host indices).
    counts = rng.multinomial(n_hosts, np.full(n_hosts, 1.0 / n_hosts), size=n_boot)
    total_n = counts @ n
    mae_model = (counts @ s_model) / total_n
    mae_base = (counts @ s_base) / total_n
    return pd.DataFrame({
        "mae_model": mae_model,
        "mae_baseline": mae_base,
        "improvement_baht": mae_base - mae_model,
        "improvement_pct": (mae_base - mae_model) / mae_base,
    })


def percentile_ci(samples: pd.DataFrame, point: dict, level: float = 0.95) -> pd.DataFrame:
    """Percentile CIs for each bootstrap column, next to the point estimate on the full sample."""
    lo, hi = (1 - level) / 2, 1 - (1 - level) / 2
    return pd.DataFrame({
        "estimate": pd.Series(point),
        f"ci_{lo:.1%}": samples.quantile(lo),
        f"ci_{hi:.1%}": samples.quantile(hi),
    })
