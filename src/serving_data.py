"""Write the slim listings file the deployed app reads, from the training split.

The full training file (data/processed/train.parquet) has 90 columns, including host names,
bios and profile links, and is not committed. The server only needs a few columns for the
comparables, the district lookup and the landing-page map, so this writes just those to
data/serving/listings.parquet, which is small enough to commit and ship in the Docker image.

    py -m src.serving_data
"""

from pathlib import Path

import pandas as pd

from src.comparables import COLUMNS, SERVING_PATH, TRAIN_PATH


def main() -> None:
    df = pd.read_parquet(TRAIN_PATH, columns=COLUMNS)
    SERVING_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_parquet(SERVING_PATH, index=False, compression="zstd")
    size_kb = Path(SERVING_PATH).stat().st_size / 1024
    print(f"Wrote {len(df):,} listings x {len(COLUMNS)} columns to {SERVING_PATH} ({size_kb:,.0f} KB)")


if __name__ == "__main__":
    main()
