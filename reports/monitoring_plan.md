# Monitoring, Retraining and Rollback Plan: Bangkok Price Suggestion Model

**Model:** `hist_gboost_tuned` (SHA-256 `e79b3e33e925…`), served by `src/serve.py`.
**Applies to:** any production or pilot use. See the model card for the current recommendation,
which is *do not deploy yet*.

## 1. What is logged

For every request: a timestamp, the model SHA-256, the validated input row, the suggested
price and range, any cautions, and any validation errors. When the analyst publishes the
listing, log the **published price** and the listing id. When the next quarterly Inside Airbnb
snapshot arrives, join on listing id to get the **asking price the listing actually shows**.
Host identifiers are not logged, beyond what is needed for the host-grouped evaluation.

## 2. Checks and alert thresholds

The reference values come from training and from Part F, and are stored in
`models/serving_metadata.json` and `reports/`. PSI is computed with `src/monitoring.py`.

| Check | Frequency | Warn | Alert (act) | Reference |
|---|---|---|---|---|
| Service errors (HTTP 5xx) | Continuous | > 0.5% of requests | > 1% or any outage > 15 min | 0 in testing |
| Validation rejects (HTTP 422) | Daily | > 5% of requests | > 15% | Rising rates usually mean an upstream form or schema change |
| Input drift, per feature PSI vs training | Weekly (≥ 200 requests) | > 0.10 | > 0.25 | All features < 0.06 vs March, except `minimum_nights` (1.49) |
| Share of requests with no amenities | Weekly | > 5% | > 15% | ~0% in training; a parse failure silently under-prices |
| Prediction PSI vs training predictions | Weekly | > 0.10 | > 0.25 | 0.07 on the March snapshot |
| Analyst override: share of suggestions changed by > 20% | Monthly | > 40% | > 60% | No baseline yet; set it in the shadow period |
| RMSE(log price) on new listings, against the next snapshot's price | Quarterly | > 0.52 | > 0.55 | 0.468 (test), 0.503 (March, new to model) |
| MAE improvement over the median baseline, same listings | Quarterly | < 20% | < 15% (the Part A bar) | 26.9% (test), 24.6% (March) |
| 80% range coverage | Quarterly | outside 75-85% | outside 70-90% | 78.6% (March, new to model) |
| Error by room type, price band and neighbourhood | Quarterly | any group's RMSE(log) up > 15% vs Part F | up > 30% | Part F tables |

A **warn** goes to the model owner for review within a week. An **alert** pages the owner. If it
concerns model quality rather than the service, the owner decides within two working days
whether to roll back (section 4) or to fall back to the baseline.

## 3. Retraining

* **Schedule:** quarterly, when Inside Airbnb publishes a new Bangkok snapshot (recent ones:
  2025-12-28, 2026-03-30, 2026-06-29, 2026-09-22). Retrain early on any quality alert.
* **Procedure:** rerun notebooks 02-06 on the new snapshot: a new host-grouped, price-stratified
  test split, the leakage audit, and the same search space. Seasonality is real (the same
  listings asked about 7% less in September than in March), so consider training on the two
  latest snapshots, deduplicated by listing, to cover more than one season.
* **Promotion (champion/challenger):** the challenger replaces the current model only if, on
  the *new* snapshot's untouched test set, it has lower RMSE(log price) than the current model,
  passes the Part A bar, and does not make any Part F subgroup more than 15% worse. The new
  model gets a new SHA-256, `serving_metadata.json` and `frozen_model.json`.

## 4. Rollback

1. Keep every promoted model as a versioned pair: `candidate_model.joblib` and
   `serving_metadata.json`, named by SHA-256.
2. To roll back, restore the previous pair and restart the service. `PricePredictor` refuses
   to start if the model and metadata hashes don't match, so a half-finished rollback fails
   loudly instead of serving an unvalidated model.
3. If no model version is trustworthy, serve the **neighbourhood x room-type median** (the
   Part E baseline) and label suggestions as "comparable median". That is the analyst's
   current method, so service degrades gracefully.
4. Record the incident, the alert that triggered it and the model versions involved.

## 5. Likely failure modes

| Failure mode | Evidence so far | Detection | Mitigation |
|---|---|---|---|
| **Seasonal price shift** | Same listings: September prices ≈ 0.93x March. Median asking price 1,998 THB in March vs 1,600 in September | Prediction PSI; quarterly bias by price band | Train across seasons; consider a season feature |
| **Minimum-stay mix shift** | `minimum_nights` PSI 1.49 vs March (median 1 → 2 nights). It is the 3rd most important input | Feature PSI | Check for a policy or platform change before retraining |
| **Under-pricing expensive listings** | Top price quintile (> 3,000 THB): prices ~33% too low on average | Quarterly bias by price band; caution flag on each suggestion | Flag in the UI; the analyst sets the price |
| **Hotel, private and shared rooms** | RMSE(log) 0.60-0.76 vs 0.42 for entire homes | Room-type breakdown | Caution flag; consider a separate model |
| **Outdated station table** | No MRT Yellow/Pink or SRT Red line stations. Some high-error districts (Bang Khen, Min Buri) lie on the Pink line | Error by neighbourhood | Add the missing stations, then retrain |
| **Upstream format change** | `amenities` is parsed from a JSON-like string; `price` is cleaned from text | No-amenities share; 422 rate; price parse failures | Schema test in the ingestion step |
| **Data-quality outliers and placeholders** | e.g. "调房备用" ("room-swap reserve") listings among the largest errors | Large-error review each quarter | Part C outlier rule; exclude placeholders |
