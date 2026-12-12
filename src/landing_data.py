"""Export the small, static dataset behind the marketing landing page.

    python -m src.landing_data

Writes web/public/landing/city.json: a sample of training listings (location, asking price,
room type, district), per-district figures and simplified district boundaries, the BTS/MRT lines
and a log-price histogram. Only the training split is read: the test set stays untouched.
"""

from __future__ import annotations

import json
import math
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
STATIONS = ROOT / "data" / "external" / "bts_mrt_stations.csv"
OUT = ROOT / "web" / "public" / "landing" / "city.json"
# District polygons published by Inside Airbnb alongside the same snapshot (CC BY 4.0).
BOUNDARIES = ROOT / "data" / "external" / "bangkok_neighbourhoods.geojson"
BOUNDARIES_URL = ("https://data.insideairbnb.com/thailand/central-thailand/"
                  "bangkok/2026-09-22/visualisations/neighbourhoods.geojson")
SIMPLIFY_DEG = 0.0001  # about 11 m: invisible at city scale, a fraction of the vertices

SAMPLE_SIZE = 12000
SEED = 42
MAX_HOP_KM = 6.0  # break a line rather than draw a hop longer than this

# Rows of the station table that serve more than one line.
INTERCHANGES = {
    "BTS Interchange": ["BTS Sukhumvit", "BTS Silom"],
    "BTS/MRT Interchange": None,  # resolved per station below
    "BTS Silom/Gold": ["BTS Silom", "BTS Gold"],
    "MRT Blue/Purple": ["MRT Blue", "MRT Purple"],
}
BTS_MRT = {
    "Asok": ["BTS Sukhumvit", "MRT Blue"],
    "Sala Daeng": ["BTS Silom", "MRT Blue"],
    "Bang Wa": ["BTS Silom", "MRT Blue"],
}


def _km(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat = math.radians((a[0] + b[0]) / 2)
    dy = (a[0] - b[0]) * 111.0
    dx = (a[1] - b[1]) * 111.0 * math.cos(lat)
    return math.hypot(dx, dy)


def _chain(points: list[tuple[float, float]]) -> list[list[list[float]]]:
    """Order stations into polylines by greedy nearest neighbour, starting from the station
    farthest from the line's centre, and split wherever the next hop is implausibly long."""
    pts = list(dict.fromkeys(points))
    if len(pts) < 2:
        return []
    centre = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    current = max(pts, key=lambda p: _km(p, centre))
    remaining = [p for p in pts if p != current]
    segments, segment = [], [current]
    while remaining:
        nxt = min(remaining, key=lambda p: _km(p, current))
        remaining.remove(nxt)
        if _km(nxt, current) > MAX_HOP_KM:
            if len(segment) > 1:
                segments.append(segment)
            segment = []
        segment.append(nxt)
        current = nxt
    if len(segment) > 1:
        segments.append(segment)
    return [[[round(lat, 4), round(lon, 4)] for lat, lon in seg] for seg in segments]


def build_lines(stations: pd.DataFrame) -> list[dict]:
    by_line: dict[str, list[tuple[float, float]]] = {}
    for row in stations.itertuples(index=False):
        if row.line in INTERCHANGES:
            lines = INTERCHANGES[row.line] or BTS_MRT.get(row.name, [])
        else:
            lines = [row.line]
        for line in lines:
            by_line.setdefault(line, []).append((row.latitude, row.longitude))
    return [{"line": line, "segments": _chain(pts)} for line, pts in sorted(by_line.items())]


def _simplify(ring: list[list[float]], tol: float) -> list[list[float]]:
    """Douglas-Peucker on a [lon, lat] ring (iterative, keeps both ends)."""
    if len(ring) < 5:
        return ring
    keep = [False] * len(ring)
    keep[0] = keep[-1] = True
    stack = [(0, len(ring) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = ring[a][:2], ring[b][:2]
        dx, dy = x2 - x1, y2 - y1
        norm = math.hypot(dx, dy) or 1e-12
        best, idx = -1.0, -1
        for i in range(a + 1, b):
            x, y = ring[i][:2]
            d = abs(dy * (x - x1) - dx * (y - y1)) / norm
            if d > best:
                best, idx = d, i
        if best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(ring, keep) if k]


def build_boundaries(districts: list[str]) -> list[list[list[list[float]]]]:
    """Per district (same order as `districts`): a list of rings, each [[lat, lon], ...]."""
    if not BOUNDARIES.exists():
        BOUNDARIES.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(BOUNDARIES_URL, BOUNDARIES)
    geo = json.loads(BOUNDARIES.read_text(encoding="utf-8"))
    rings: dict[str, list] = {}
    for f in geo["features"]:
        g = f["geometry"]
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        for poly in polys:
            for ring in poly:
                # A closed ring starts and ends on the same point, which Douglas-Peucker can't
                # use as a baseline: split it at the vertex farthest from the start instead.
                far = max(range(len(ring)), key=lambda i: math.hypot(ring[i][0] - ring[0][0],
                                                                     ring[i][1] - ring[0][1]))
                simple = _simplify(ring[:far + 1], SIMPLIFY_DEG)[:-1] + _simplify(ring[far:], SIMPLIFY_DEG)
                if len(simple) >= 4:
                    rings.setdefault(f["properties"]["neighbourhood"], []).append(
                        [[round(lat, 5), round(lon, 5)] for lon, lat, *_ in simple])
    return [rings.get(d, []) for d in districts]


def main() -> None:
    from src.comparables import listings_path

    df = pd.read_parquet(listings_path(), columns=["latitude", "longitude", "price", "room_type",
                                          "neighbourhood_cleansed"])
    df = df.dropna(subset=["latitude", "longitude", "price", "room_type", "neighbourhood_cleansed"])

    room_types = df["room_type"].value_counts().index.tolist()
    districts = sorted(df["neighbourhood_cleansed"].unique().tolist())
    rt_idx = {r: i for i, r in enumerate(room_types)}
    d_idx = {d: i for i, d in enumerate(districts)}

    sample = df.sample(n=min(SAMPLE_SIZE, len(df)), random_state=SEED)
    points = [[round(r.latitude, 4), round(r.longitude, 4), int(round(r.price)),
               rt_idx[r.room_type], d_idx[r.neighbourhood_cleansed]]
              for r in sample.itertuples(index=False)]

    # Per-district figures on the full training split; lat/lon is the median listing position,
    # used by the landing page's live pricer as a representative point in the district.
    district_stats = []
    for name, g in df.groupby("neighbourhood_cleansed"):
        by_room = g.groupby("room_type")["price"].agg(["median", "size"])
        district_stats.append({
            "name": name,
            "count": int(len(g)),
            "median": int(g["price"].median()),
            "lat": round(float(g["latitude"].median()), 4),
            "lon": round(float(g["longitude"].median()), 4),
            "by_room": {rt: {"median": int(row["median"]), "count": int(row["size"])}
                        for rt, row in by_room.iterrows()},
        })
    district_stats.sort(key=lambda d: -d["count"])

    # Histogram on a log scale, so the long luxury tail is visible as a skyline.
    edges = np.geomspace(100, 100_000, 41)
    counts, _ = np.histogram(df["price"].clip(edges[0], edges[-1]), bins=edges)

    q = df["price"].quantile([0.5, 0.9, 0.99])
    payload = {
        "source": "Inside Airbnb Bangkok, 2026-09-22 snapshot (CC BY 4.0), training split",
        "stats": {
            "listings": int(len(df)),
            "median_price": int(q[0.5]),
            "p90_price": int(q[0.9]),
            "p99_price": int(q[0.99]),
            "max_price": int(df["price"].max()),
            "room_types": {k: int(v) for k, v in df["room_type"].value_counts().items()},
        },
        "room_types": room_types,
        "districts": districts,
        "district_stats": district_stats,
        "points": points,  # [lat, lon, price, room_types index, districts index]
        "boundaries": build_boundaries(districts),
        "lines": build_lines(pd.read_csv(STATIONS)),
        "hist": {"edges": [int(e) for e in edges], "counts": [int(c) for c in counts]},
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB, "
          f"{len(points):,} points, {len(payload['lines'])} lines)")


if __name__ == "__main__":
    main()
