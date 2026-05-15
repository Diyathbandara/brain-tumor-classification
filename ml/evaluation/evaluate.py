"""
Full evaluation script.

Usage:
    python ml/evaluation/evaluate.py \
        --checkpoint ml/checkpoints/best_model.pth \
        --arch efficientnet_b4 \
        --test-dir data/processed/test \
        --output ml/experiments/results/efficientnet_b4_final.json
"""

import argparse
import json
import logging
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader
from tqdm import tqdm

from ml.data.augment import get_val_test_transform
from ml.data.dataset import BrainTumourDataset
from ml.evaluation.metrics import compute_metrics

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def evaluate(checkpoint: str, arch: str, test_dir: str, output: str) -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    if arch == "resnet50":
        from ml.models.resnet50 import build_resnet50
        model = build_resnet50(num_classes=4, pretrained=False)
    elif arch == "efficientnet_b4":
        from ml.models.efficientnet import build_efficientnet_b4
        model = build_efficientnet_b4(num_classes=4, pretrained=False)
    else:
        raise ValueError(f"Unknown arch: {arch!r}")

    state = torch.load(checkpoint, map_location=device)
    model.load_state_dict(state.get("model_state_dict", state))
    model.to(device).eval()

    dataset = BrainTumourDataset(test_dir, transform=get_val_test_transform())
    loader = DataLoader(dataset, batch_size=32, shuffle=False, num_workers=4)

    all_preds: list[int] = []
    all_labels: list[int] = []
    all_probs: list[np.ndarray] = []

    with torch.no_grad():
        for images, labels in tqdm(loader, desc="Evaluating"):
            images = images.to(device)
            logits = model(images)
            probs = torch.softmax(logits, dim=1).cpu().numpy()
            preds = logits.argmax(dim=1).cpu().numpy()
            all_probs.append(probs)
            all_preds.extend(preds.tolist())
            all_labels.extend(labels.numpy().tolist())

    y_prob = np.concatenate(all_probs, axis=0)
    metrics = compute_metrics(all_labels, all_preds, y_prob)

    output_path = Path(output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w") as f:
        json.dump(metrics, f, indent=2)

    logger.info(f"Results saved to {output_path}")
    logger.info(f"Accuracy: {metrics['accuracy']:.4f}  Macro F1: {metrics['f1_macro']:.4f}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate a trained checkpoint on the test set.")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--arch", default="efficientnet_b4")
    parser.add_argument("--test-dir", required=True, dest="test_dir")
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    evaluate(args.checkpoint, args.arch, args.test_dir, args.output)
