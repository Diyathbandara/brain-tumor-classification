import logging
from pathlib import Path

import torch

logger = logging.getLogger(__name__)


class EarlyStopping:
    """Stop training when val_f1_macro has not improved for `patience` epochs."""

    def __init__(self, patience: int = 7, min_delta: float = 1e-4):
        self.patience = patience
        self.min_delta = min_delta
        self.best_score: float = -float("inf")
        self.counter: int = 0
        self.stop: bool = False

    def __call__(self, score: float) -> bool:
        if score > self.best_score + self.min_delta:
            self.best_score = score
            self.counter = 0
        else:
            self.counter += 1
            if self.counter >= self.patience:
                self.stop = True
                logger.info(f"Early stopping after {self.counter} epochs without improvement.")
        return self.stop


class ModelCheckpoint:
    """Save the model whenever val_f1_macro improves."""

    def __init__(self, save_dir: str, filename: str = "best_model.pth"):
        self.save_dir = Path(save_dir)
        self.save_dir.mkdir(parents=True, exist_ok=True)
        self.best_score: float = -float("inf")
        self.best_path: Path = self.save_dir / filename

    def __call__(self, model: torch.nn.Module, score: float, epoch: int) -> bool:
        if score > self.best_score:
            self.best_score = score
            torch.save(model.state_dict(), str(self.best_path))
            logger.info(f"Checkpoint saved: {self.best_path} (val_f1={score:.4f} @ epoch {epoch})")
            return True
        return False
