# Model Card: Bangkok Nightly Price Suggestion

**Recommendation: do not deploy yet.** The model is clearly better than the analyst-style
baseline, but it misses the accuracy bar we fixed before modelling by a wide margin (details
in the last section).

## Model

* `HistGradientBoostingRegressor` trained on log price, inside one scikit-learn pipeline that
  covers feature engineering, imputation, encoding, TF-IDF of the description and a bag of
  amenities. Tuned with host-grouped cross-validation (CV).
* Frozen artefact: `models/candidate_model.joblib`, SHA-256 `e79b3e33e925…`. Served by
  `python -m src.serve`, with input validation.
* Data: Inside Airbnb Bangkok, snapshot of 2026-09-22 (CC BY 4.0). Trained on 22,930 listings
  (an 80% split grouped by host). Columns that a new listing would not have (reviews,
  occupancy, revenue) were excluded.

## Intended use

* **For:** suggesting an asking price, with an 80% range and caution flags, to an analyst who
  reviews it before a **new** listing is published.
* **Not for:** setting prices automatically, existing listings with booking history, other
  cities, or making judgements about hosts.

## Performance

| | Model | Median baseline* | Improvement (95% CI)** |
|---|---|---|---|
| Test MAE, all rows | **1,160 THB** (774-1,730) | 1,587 THB (1,161-2,171) | 427 THB (339-541); **26.9% (19.1-36.1%)** |
| Test MAE, outlier rule applied | 803 THB (630-1,051) | 1,192 THB | 32.6% (26.7-38.9%) |
| Test RMSE(log price) | 0.468 | 0.683 | |
| Typical error (median absolute % error) | 23% | 37% | |
| 5-fold host-grouped CV (training) | RMSE(log) 0.491 ± 0.025 | 0.721 | |

\*The baseline is the median price for each neighbourhood and room type.
\*\*Bootstrap intervals that resample hosts. The test set was evaluated once.

**Weaker for (CV):** hotel rooms (RMSE(log) 0.76), shared rooms (0.61) and private rooms
(0.60), compared with 0.42 for entire homes. Listings above 3,000 THB are priced about 33% too
low on average. Listings below 950 THB are priced too high. Weaker districts include Wang Thong
Lang, Bang Khen, Min Buri, Bangkok Noi, Din Daeng and Don Mueang. The service attaches a
caution to every suggestion in these groups.

**What drives it:** guest capacity and bedrooms (the property group: +0.071 RMSE(log) when
removed), then amenities (+0.019), location (+0.008) and description text (+0.003). Host
features add nothing (−0.001).

**Drift (2026-03-30 snapshot, six months earlier):** on listings and hosts the model never
saw, RMSE(log) was 0.503 and MAE 1,938 THB. That is still 24.6% better than the baseline, and
the 80% range covered 78.6% of actual prices. The same listings asked about 7% more in March,
and the mix of minimum stays shifted sharply (PSI 1.49), so seasonality is the main risk.

## Limitations and ethics

* The target is an *asking* price, not what guests actually paid. The model learns what hosts
  ask, including over-priced listings that never get booked.
* MAE in baht is dominated by a small high-price tail (test RMSE in baht 15,605 against an MAE
  of 1,160).
* Locations are jittered by up to 150 m. The station table lacks the MRT Yellow/Pink and SRT
  Red lines, which may hurt the Pink-line districts listed above.
* Host-profile features (superhost, verification, number of listings) gave no measurable
  benefit. They should be dropped in the next version: they add nothing and would let the
  suggestion depend on who the host is rather than on the property.
* No individual host is identified or profiled. Error analysis uses listing attributes only.

## Recommendation against the Part A bar

| Criterion, fixed before modelling | Result | Met? |
|---|---|---|
| Test MAE ≤ 250 THB | 1,160 THB (803 with the outlier rule applied) | **No** |
| ≥ 15% MAE improvement over the baseline | 26.9% | Yes |
| Lower 95% CI bound of the improvement > 0 | +339 THB | Yes |

**Do not deploy yet.** The improvement over the analyst-style baseline is real and holds
across the bootstrap and the earlier snapshot. But the absolute error is 4-5 times the agreed
bar, and we will not lower the bar after seeing the result. Next steps:

1. Run a **shadow pilot**: log suggestions next to the analyst's own prices without showing
   them to anyone, to measure real override rates.
2. Fix the known gaps: train on more than one season, add the missing stations, and drop the
   host-profile features.
3. Look again at whether a 250 THB MAE is achievable from listing attributes alone. Even the
   best case here (the outlier rule applied) is 803 THB.

The monitoring, retraining and rollback plan is in `reports/monitoring_plan.md`.
