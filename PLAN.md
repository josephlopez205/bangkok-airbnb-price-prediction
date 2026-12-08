# Pricing Short-Term Rentals in Bangkok

**Course:** Machine Learning and Deep Learning (graduate)
**Unit 2:** End-to-End Machine Learning Project
**Format:** Teams of 2 or 3 · 4 weeks · 100 marks (plus 5 bonus)

## 1. Scenario

A property-management company wants to suggest a nightly asking price to hosts who are about to publish a **new** listing in Bangkok. Today an analyst picks the price by looking at a few nearby listings. Your team will build, evaluate and package a regression system that does this job, and will advise whether it is good enough to deploy.

### Learning outcomes

- Turn a business need into a well-defined learning problem with a justified performance measure.
- Build a leakage-free, reproducible preprocessing and modelling pipeline in scikit-learn.
- Select and tune models with sound validation, and quantify uncertainty in the results.
- Analyse errors, communicate limitations and plan deployment and monitoring.

## 2. Dataset

**Inside Airbnb, Bangkok, detailed listings, snapshot of 22 September 2026.** About 30,900 listings and 90 columns, mixing numeric, categorical, text, date and geographic fields. Some prices are missing.

- [Direct download (`listings.csv.gz`)](https://data.insideairbnb.com/thailand/central-thailand/bangkok/2026-09-22/data/listings.csv.gz)
- [Download page](https://insideairbnb.com/get-the-data/)
- [Data dictionary](https://docs.google.com/spreadsheets/d/1iWCNJcSutYqpULSQHlNyGInUvHg2BoUGoNRIGa6Szc4/edit?usp=sharing)
- [Data assumptions](https://insideairbnb.com/data-assumptions/)

**License:** CC BY 4.0. Credit Inside Airbnb in your report.

Notes:

- The site generally keeps only about the last 12 months of snapshots. Save your copy on the first day and record its SHA-256 checksum.
- Locations are anonymised and may be up to about 150 m from the true address.
- **Target:** `price`, the advertised nightly price in Thai baht. It is an asking price, not a confirmed transaction price.
- Use only public listing attributes. Do not try to identify or profile individual hosts.

## 3. Tasks

The parts follow the order of the unit. Items marked **Graduate** are required of all teams.

### Part A. Look at the big picture (8 marks)

- [ ] Frame the problem: type of supervision, task, batch or online learning, who consumes the output, and what happens downstream.
- [ ] Compare RMSE, MAE and RMSE on log price. Use **RMSE on log price** to select models and also report **MAE in baht**. Explain what each one rewards and penalises.
- [ ] List at least five assumptions and how you will check them.
- [ ] **Graduate:** Before any modelling, state the MAE at which you would recommend deployment, and why.

### Part B. Get the data and create a test set (10 marks)

- [ ] Write a function that downloads, caches and loads the data. Summarise types, missing values, cardinality and distributions.
- [ ] Set aside 20% as a test set, grouped by `host_id` and stratified by price band (see [starter code](#6-starter-code)). Do not look at it again until Part F.
- [ ] **Graduate:** Compare cross-validation scores from a random split and a host-grouped split on the training data. Explain the difference.

### Part C. Explore and visualise (12 marks)

- [ ] Map listings by location, using colour for price and marker size or density for supply.
- [ ] Study correlations (Pearson and Spearman) and the price distribution by neighbourhood and room type.
- [ ] Create and test at least three new features, for example bedrooms per guest, host tenure in days, distance to the nearest BTS or MRT station (cite the station source), or amenity count.
- [ ] State a rule for outliers and implausible prices. Learn any thresholds from training data only, and report results with and without the filtered rows.

### Part D. Prepare the data (20 marks)

- [ ] Impute missing values and justify each strategy. Add missing-value indicators where absence may be informative.
- [ ] Encode categorical fields, including rare categories. Extract features from `amenities` and from at least one free-text field.
- [ ] Apply suitable scaling and transformations, including for skewed features and the target.
- [ ] Write at least one custom transformer, such as geographic cluster similarity, with `fit`, `transform` and `get_feature_names_out`.
- [ ] Put every learned step in a single `Pipeline` / `ColumnTransformer`.
- [ ] **Graduate:** Audit for leakage. Decide which columns would not exist for a new listing (review scores, review counts, occupancy) or are derived from price (check `estimated_revenue_l365d`). Give the reason for every exclusion.

### Part E. Select, train and fine-tune (20 marks)

- [ ] Build a naive baseline: the median price for each neighbourhood and room type.
- [ ] Compare at least four model families: regularised linear regression, support vector regression, random forest and gradient boosting. Report training and validation error, with mean and standard deviation over grouped 5-fold cross-validation.
- [ ] Tune the two best with grid search or randomised search, including preprocessing choices (for example, number of geographic clusters or imputation method).
- [ ] Try feature selection (such as `SelectFromModel`) and one voting or stacking ensemble.
- [ ] **Graduate:** Run an ablation study that removes one feature group at a time (location, property, host, amenities, text) and reports the change in error.

### Part F. Analyse errors and evaluate on the test set (15 marks)

- [ ] Report permutation importance and examine the 20 largest errors.
- [ ] Break down error by neighbourhood, room type and price band. Identify who would be poorly served.
- [ ] Freeze the model, then evaluate **once** on the test set against the baseline.
- [ ] **Graduate:** Give a 95% bootstrap confidence interval, resampling by host, for test MAE and for the improvement over the baseline.

### Part G. Launch, monitor and maintain (10 marks)

- [ ] Save the full pipeline and serve it through a small script or REST endpoint with input validation.
- [ ] Apply the frozen model to an earlier Bangkok snapshot (from the download page if listed, otherwise by request to Inside Airbnb). Measure changes in feature distributions and error. Treat this as a drift exercise, not as proof of future performance.
- [ ] Write a monitoring and retraining plan with alert thresholds, rollback steps and likely failure modes.
- [ ] Write a one-page model card and a clear deploy / do not deploy recommendation.

### Bonus: A first neural network (up to 5 marks)

- [ ] Train a multilayer perceptron on the same folds and features. Compare accuracy, training time and sensitivity to random seeds with your best tree-based model. Do this before the final test evaluation.

## 4. Schedule and deliverables

| Week | Work          | Checkpoint                                       |
|------|---------------|--------------------------------------------------|
| 1    | Parts A and B | One-page problem statement and frozen test split |
| 2    | Parts C and D | Exploration notebook and working pipeline        |
| 3    | Part E        | Model comparison table                           |
| 4    | Parts F and G | Final submission and 10-minute presentation      |

**Submit:**

- A Git repository or Colab notebook that runs from top to bottom, with fixed random seeds and listed library versions. Keep a copy of your work and data outside the temporary Colab runtime.
- A report of at most 8 pages, excluding references and appendix.
- The saved model pipeline, inference script and model card.
- A contribution statement from each member, including any use of AI tools as permitted by course policy.

## 5. Marking rubric

| Component               | Marks   | What earns full marks                                                   |
|-------------------------|---------|-------------------------------------------------------------------------|
| A. Framing              | 8       | Clear objective, justified metric and threshold, testable assumptions   |
| B. Data and test set    | 10      | Reproducible loading, correct grouped split, split comparison           |
| C. Exploration          | 12      | Informative figures, tested features, defensible outlier rule           |
| D. Preparation          | 20      | One leakage-free pipeline, sound custom transformer, justified exclusions |
| E. Modelling            | 20      | Fair comparison, sensible search, ablation results                      |
| F. Evaluation           | 15      | Subgroup analysis, single test run, confidence intervals                |
| G. Deployment           | 10      | Working inference, realistic monitoring, honest recommendation          |
| Report and presentation | 5       | Concise, accurate and understandable to a business audience             |
| **Total**               | **100** | Bonus: up to 5 additional marks                                         |

Marks reward sound method and reasoning, not the lowest error. Using test data for any modelling decision, or leaving target leakage in the final model, forfeits the marks for Part F.

## 6. Starter code

This loads the data and creates the required test split.

```python
import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedGroupKFold

URL = ("https://data.insideairbnb.com/thailand/central-thailand/"
       "bangkok/2026-09-22/data/listings.csv.gz")
raw = pd.read_csv(URL, low_memory=False)

# price may be stored as text such as "$1,234.00" (the values are THB)
raw["price"] = pd.to_numeric(
    raw["price"].astype(str).str.replace(r"[$,]", "", regex=True),
    errors="coerce")
data = raw[raw["price"] > 0].reset_index(drop=True)

# 20% test set: no host on both sides, similar price mix on both
bins = pd.qcut(np.log(data["price"]), q=5, labels=False, duplicates="drop")
splitter = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)
train_idx, test_idx = next(splitter.split(data, bins, data["host_id"]))
train, test = data.iloc[train_idx].copy(), data.iloc[test_idx].copy()
assert set(train["host_id"]).isdisjoint(test["host_id"])
```