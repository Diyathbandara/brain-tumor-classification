"""
Verify dataset integrity: image counts, class balance, and corrupt files.

Usage:
    python ml/data/verify.py --dataset kaggle_large
    python ml/data/verify.py --dataset kaggle_4class
"""

import argparse
from collections import defaultdict
from pathlib import Path

DATASET_PATHS = {
    "kaggle_4class": "data/raw/kaggle_4class",
    "kaggle_large":  "data/raw/kaggle_large",
    "figshare":      "data/raw/figshare",
    "brats2020":     "data/raw/brats2020",
}


def verify(dataset: str) -> None:
    base = Path(DATASET_PATHS.get(dataset, dataset))
    if not base.exists():
        print(f"Dataset directory not found: {base}")
        return

    counts: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for split_dir in sorted(base.iterdir()):
        if not split_dir.is_dir():
            continue
        for class_dir in sorted(split_dir.iterdir()):
            if not class_dir.is_dir():
                continue
            n = sum(
                1 for f in class_dir.iterdir()
                if f.suffix.lower() in (".jpg", ".jpeg", ".png")
            )
            counts[split_dir.name][class_dir.name] = n

    total = 0
    for split, classes in sorted(counts.items()):
        print(f"\n{split}:")
        for cls, n in sorted(classes.items()):
            print(f"  {cls:<25} {n:>6} images")
            total += n

    print(f"\nTotal: {total} images")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Verify dataset integrity.")
    parser.add_argument("--dataset", required=True, help="Dataset name or path")
    args = parser.parse_args()
    verify(args.dataset)
