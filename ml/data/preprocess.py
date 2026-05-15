"""
Batch preprocessing pipeline: resize all images from the raw dataset to 224x224 PNG.

Usage:
    python ml/data/preprocess.py --source data/raw/kaggle_large --output data/processed
"""

import argparse
import logging
from pathlib import Path

from PIL import Image

IMG_SIZE = 224

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger(__name__)

# Kaggle dataset split directory names
_SPLIT_MAP = {
    "training": "train",
    "train": "train",
    "testing": "test",
    "test": "test",
    "validation": "val",
    "val": "val",
}


def _normalise_class(name: str) -> str:
    """Normalise Kaggle class names to the project's label scheme."""
    name = name.lower()
    # "no_tumor" / "notumor" -> "no_tumour"
    if name in ("no_tumor", "notumor", "no_tumour", "no"):
        return "no_tumour"
    # Strip trailing suffixes
    name = name.replace("_tumor", "").replace("_tumour", "")
    return name


def preprocess(source: str, output: str, size: int = IMG_SIZE) -> None:
    source_path = Path(source)
    output_path = Path(output)
    errors: list[tuple[str, str]] = []

    for split_dir in sorted(source_path.iterdir()):
        if not split_dir.is_dir():
            continue
        split_name = _SPLIT_MAP.get(split_dir.name.lower(), split_dir.name.lower())

        for class_dir in sorted(split_dir.iterdir()):
            if not class_dir.is_dir():
                continue
            class_name = _normalise_class(class_dir.name)
            dest_dir = output_path / split_name / class_name
            dest_dir.mkdir(parents=True, exist_ok=True)

            for img_file in sorted(class_dir.iterdir()):
                if img_file.suffix.lower() not in (".jpg", ".jpeg", ".png"):
                    continue
                dest_file = dest_dir / (img_file.stem + ".png")
                try:
                    img = Image.open(img_file).convert("RGB")
                    img = img.resize((size, size), Image.Resampling.LANCZOS)
                    img.save(dest_file, format="PNG")
                except Exception as exc:
                    errors.append((str(img_file), str(exc)))
                    logger.error(f"Failed: {img_file}: {exc}")

    if errors:
        error_log = output_path / "errors.log"
        error_log.parent.mkdir(parents=True, exist_ok=True)
        error_log.write_text("\n".join(f"{p}: {e}" for p, e in errors))
        logger.warning(f"{len(errors)} errors logged to {error_log}")

    logger.info(f"Preprocessing complete. Output: {output_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Preprocess raw MRI images to 224x224 PNG."
    )
    parser.add_argument("--source", required=True, help="Path to raw dataset root")
    parser.add_argument("--output", required=True, help="Path to processed output dir")
    parser.add_argument("--size", type=int, default=IMG_SIZE, help="Output image size")
    args = parser.parse_args()
    preprocess(args.source, args.output, args.size)
