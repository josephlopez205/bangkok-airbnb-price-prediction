# Bangkok Airbnb Price Prediction

End-to-end ML project: suggest a nightly asking price (THB) for new Bangkok Airbnb listings,
using the Inside Airbnb Bangkok snapshot of 2026-09-22. See [PLAN.md](PLAN.md) for the full brief.

## Setup

```
pip install -r requirements.txt
```

## Serving the model

From the project root (requires `models/` from notebooks 05 and 07):

```
python -m src.serve --predict examples/new_listing.json   # price one file, no server
python -m src.serve --port 8000                           # GET /health, POST /predict
```

## Structure

- `notebooks/` — one notebook per part of the brief, run top to bottom in order.
- `src/` — reusable code imported by the notebooks (data loading/caching, custom transformers, etc.).
- `data/` — not committed; `raw/` holds the cached snapshot + SHA-256 checksum, `processed/`
  holds the frozen train/test split.
- `models/` — not committed; saved pipeline artifacts.
- `reports/figures/` — exported plots.

## Progress

- [x] Part A — Look at the big picture (`notebooks/01_business_framing.ipynb`)
- [x] Part B — Get the data and create a test set (`notebooks/02_data_and_test_split.ipynb`)
- [x] Part C — Explore and visualise (`notebooks/03_exploration.ipynb`)
- [x] Part D — Prepare the data (`notebooks/04_data_preparation.ipynb`)
- [x] Part E — Select, train and fine-tune (`notebooks/05_modeling.ipynb`)
- [x] Part F — Analyse errors and evaluate on the test set (`notebooks/06_evaluation.ipynb`)
- [x] Part G — Launch, monitor and maintain (`notebooks/07_deployment.ipynb`, `src/serve.py`, `reports/model_card.md`, `reports/monitoring_plan.md`)
- [ ] Bonus — Neural network
