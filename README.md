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
python -m src.serve --port 8000                           # web app + API on http://127.0.0.1:8000
```

### Talat web app

An analyst tool for pricing new listings: place the listing on a map, describe it, and get a
suggested price with a likely range, caution flags and the nearest comparable listings. The
price the analyst actually publishes is recorded in `logs/decisions.csv`, which feeds the
pilot log (the override metric in `reports/monitoring_plan.md`).

The brand is "floating market": Talat (ตลาด) is Thai for market, so the site is set on the river at
dusk, with long-tail boats carrying real asking prices and a boat logo whose wake is a price line.
Type is Trirong (headings) and Anuphan (body), both of which draw Thai; colours and the shared
animations live in `web/src/theme.css`, the river scene in `web/src/river.css`. Every animation
stops when the system asks for reduced motion.

Requires Node.js 18+ to build, and `data/processed/train.parquet` for the comparables.

```
cd web
npm install
npm run build          # writes web/dist, which python -m src.serve then serves
```

The site has three routes: `/` is the Talat landing page, `/login` is a demo sign-in, and
`/app` is the tool itself. The sign-in is **front-end only**: any email and password create a
session in the browser's localStorage, and the API does not check it. Real authentication needs
server support before the tool is exposed beyond the pilot.

Inside `/app`, the sidebar has five tabs:
- **Price a listing** shows the suggestion, the likely range, comparables, and *price levers*. The levers
  re-price the listing with one thing changed, all in one batch call to `/api/predict`.
- **Market** explores the listing sample by room type, price band and district. Click a district on the map
  (or in the district board) to select it and outline its border.
- **History** lists recent pricings. These, and the autosaved draft, live in the browser's
  localStorage only.
- **Pilot log** shows decision KPIs and charts.
- **The model** shows accuracy and caveats.

Press `?` in the app for keyboard shortcuts (for example, Ctrl/⌘+Enter prices the listing).

The city map, price skyline, district ticker and Market tab read `web/public/landing/city.json`.
This file holds a sample of the **training** split, per-district figures and simplified district borders,
and is exported by:

```
python -m src.landing_data
```

The district borders come from Inside Airbnb's `neighbourhoods.geojson` for the same snapshot (CC BY 4.0),
stored in `data/external/bangkok_neighbourhoods.geojson` and downloaded automatically if it is missing.

For front-end development, run `python -m src.serve` and, in `web/`, `npm run dev`
(http://localhost:5173, which proxies `/api` to the Python server).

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
