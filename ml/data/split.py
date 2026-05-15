"""
Create reproducible stratified train/val/test splits.

Usage:
    python ml/data/split.py \
        --source data/raw/kaggle_large \
        --output data/splits/split_seed42.csv \
        --seed 42 --train 0.70 --val 0.15
"""

import argparse
import csv
from pathlib import Path

from sklearn.model_selection import train_test_split


def make_split(
    source: str,
    output: str,
    seed: int = 42,
    train_ratio: float = 0.70,
    val_ratio: float = 0.15,
) -> None:
    source_path = Path(source)
    rows: list[dict] = []

    for split_dir in source_path.iterdir():
        if not split_dir.is_dir():
            continue
        for class_dir in split_dir.iterdir():
            if not class_dir.is_dir():
                continue
            for img_file in class_dir.iterdir():
                if img_file.suffix.lower() in (".jpg", ".jpeg", ".png"):
                    rows.append({
                        "path": str(img_file),
                        "class": class_dir.name,
                        "original_split": split_dir.name,
                    })

    paths = [r["path"] for r in rows]
    labels = [r["class"] for r in rows]

    train_paths, temp_paths, train_labels, temp_labels = train_test_split(
        paths, labels, test_size=(1 - train_ratio), stratify=labels, random_state=seed
    )
    remaining_val = val_ratio / (1 - train_ratio)
    val_paths, test_paths, val_labels, test_labels = train_test_split(
        temp_paths, temp_labels, test_size=(1 - remaining_val), stratify=temp_labels, random_state=seed
    )

    output_path = Path(output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["path", "class", "split"])
        writer.writeheader()
        for p, c in zip(train_paths, train_labels):
            writer.writerow({"path": p, "class": c, "split": "train"})
        for p, c in zip(val_paths, val_labels):
            writer.writerow({"path": p, "class": c, "split": "val"})
        for p, c in zip(test_paths, test_labels):
            writer.writerow({"path": p, "class": c, "split": "test"})

    print(
        f"Saved to {output_path}: "
        f"{len(train_paths)} train / {len(val_paths)} val / {len(test_paths)} test"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Create reproducible dataset splits.")
    parser.add_argument("--source", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--train", type=float, default=0.70, dest="train_ratio")
    parser.add_argument("--val", type=float, default=0.15, dest="val_ratio")
    args = parser.parse_args()
    make_split(args.source, args.output, args.seed, args.train_ratio, args.val_ratio)
