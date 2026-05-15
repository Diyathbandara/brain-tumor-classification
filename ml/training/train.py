"""
Main training entry point.

Usage:
    python ml/training/train.py --config ml/experiments/configs/efficientnet_b4_aug.yaml
    python ml/training/train.py --config ml/experiments/configs/efficientnet_b4_aug.yaml \
        --resume ml/checkpoints/best_model.pth
"""

import argparse
import logging
import random

import numpy as np
import torch
import yaml

from ml.data.dataloader import build_dataloaders
from ml.training.trainer import Trainer

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def set_seed(seed: int) -> None:
    torch.manual_seed(seed)
    np.random.seed(seed)
    random.seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def load_config(path: str) -> dict:
    with open(path, "r") as f:
        return yaml.safe_load(f)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train brain tumour classifier.")
    parser.add_argument("--config", required=True, help="Path to YAML experiment config")
    parser.add_argument("--resume", default=None, help="Path to checkpoint to resume from")
    args = parser.parse_args()

    config = load_config(args.config)
    set_seed(config.get("seed", 42))
    arch = config["arch"]
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    logger.info(f"Training on device: {device}")

    if arch == "resnet50":
        from ml.models.resnet50 import build_resnet50
        model = build_resnet50(num_classes=config["num_classes"], pretrained=config["pretrained"])
    elif arch == "efficientnet_b4":
        from ml.models.efficientnet import build_efficientnet_b4
        model = build_efficientnet_b4(num_classes=config["num_classes"], pretrained=config["pretrained"])
    else:
        raise ValueError(f"Unknown arch: {arch!r}")

    if args.resume:
        state = torch.load(args.resume, map_location=device)
        model.load_state_dict(state.get("model_state_dict", state))
        logger.info(f"Resumed from {args.resume}")

    data_cfg = config["data"]
    loaders = build_dataloaders(
        processed_dir=data_cfg["processed_dir"],
        batch_size=data_cfg["batch_size"],
        num_workers=data_cfg["num_workers"],
        use_weighted_sampler=data_cfg["use_weighted_sampler"],
    )

    trainer = Trainer(model=model, arch=arch, config=config, device=device)
    trainer.train(loaders)


if __name__ == "__main__":
    main()
