"""Download, cache and load the Inside Airbnb Bangkok listings snapshot."""

import hashlib
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd

SNAPSHOT_DATE = "2026-09-22"
DATA_URL = (
    "https://data.insideairbnb.com/thailand/central-thailand/"
    f"bangkok/{SNAPSHOT_DATE}/data/listings.csv.gz"
)
RAW_DIR = Path(__file__).resolve().parents[1] / "data" / "raw"


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download_and_cache(url: str = DATA_URL, raw_dir: Path = RAW_DIR) -> Path:
    """Download `url` into `raw_dir` if not already cached, recording its SHA-256."""
    raw_dir.mkdir(parents=True, exist_ok=True)
    dest = raw_dir / Path(url).name
    checksum_path = dest.with_suffix(dest.suffix + ".sha256")

    if not dest.exists():
        urllib.request.urlretrieve(url, dest)

    digest = _sha256(dest)
    if not checksum_path.exists():
        checksum_path.write_text(f"{digest}  {dest.name}\n")
    else:
        recorded = checksum_path.read_text().split()[0]
        if recorded != digest:
            raise ValueError(
                f"Checksum mismatch for {dest}: cached file does not match "
                f"the checksum recorded on first download ({recorded} vs {digest})."
            )
    return dest


def load_listings(path: Path | None = None) -> pd.DataFrame:
    """Load the raw listings CSV, cleaning `price` into a numeric THB column."""
    if path is None:
        path = download_and_cache()
    raw = pd.read_csv(path, low_memory=False)
    raw["price"] = pd.to_numeric(
        raw["price"].astype(str).str.replace(r"[$,]", "", regex=True),
        errors="coerce",
    )
    data = raw[raw["price"] > 0].reset_index(drop=True)
    return data


def price_band(prices: pd.Series, q: int = 5) -> np.ndarray:
    """Quintile bins of log price, used to stratify the train/test split."""
    return pd.qcut(np.log(prices), q=q, labels=False, duplicates="drop")
