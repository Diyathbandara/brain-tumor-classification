import logging

import numpy as np
import torch
from sklearn.metrics import f1_score
from tqdm import tqdm

from ml.models.base import freeze_backbone, get_param_groups, unfreeze_all
from ml.training.callbacks import EarlyStopping, ModelCheckpoint
from ml.training.loss import LabelSmoothingCrossEntropy
from ml.training.scheduler import build_scheduler

logger = logging.getLogger(__name__)


class Trainer:
    def __init__(self, model: torch.nn.Module, arch: str, config: dict, device: torch.device):
        self.model = model.to(device)
        self.arch = arch
        self.config = config
        self.device = device
        self.criterion = LabelSmoothingCrossEntropy(
            smoothing=config["training"]["label_smoothing"],
            num_classes=config["num_classes"],
        )
        self.early_stopping = EarlyStopping(patience=config["training"]["early_stopping_patience"])
        self.checkpoint = ModelCheckpoint(config["checkpointing"]["save_dir"])

    def train(self, dataloaders: dict) -> None:
        cfg = self.config["training"]
        total_epochs = cfg["total_epochs"]
        stage1_epochs = cfg["stage1_epochs"]
        scheduler = None

        # Stage 1: train head only
        freeze_backbone(self.model, self.arch)
        optimizer = torch.optim.Adam(
            filter(lambda p: p.requires_grad, self.model.parameters()),
            lr=cfg["stage1_lr"],
        )

        for epoch in range(1, total_epochs + 1):
            if epoch == stage1_epochs + 1:
                # Stage 2: full fine-tune with differentiated LRs
                unfreeze_all(self.model)
                param_groups = get_param_groups(
                    self.model, self.arch, cfg["backbone_lr"], cfg["head_lr"]
                )
                optimizer = torch.optim.Adam(param_groups, weight_decay=cfg["weight_decay"])
                scheduler = build_scheduler(
                    optimizer, cfg["scheduler"], total_epochs - stage1_epochs
                )

            train_loss = self._train_epoch(dataloaders["train"], optimizer)
            val_loss, val_acc, val_f1 = self._validate(dataloaders["val"])

            if scheduler is not None:
                scheduler.step()

            logger.info(
                f"Epoch {epoch}/{total_epochs} — "
                f"train_loss={train_loss:.4f} val_loss={val_loss:.4f} "
                f"val_acc={val_acc:.4f} val_f1={val_f1:.4f}"
            )

            self.checkpoint(self.model, val_f1, epoch)
            if self.early_stopping(val_f1):
                logger.info("Early stopping triggered.")
                break

    def _train_epoch(self, loader, optimizer) -> float:
        self.model.train()
        total_loss = 0.0
        for images, labels in tqdm(loader, desc="Train", leave=False):
            images, labels = images.to(self.device), labels.to(self.device)
            optimizer.zero_grad()
            logits = self.model(images)
            loss = self.criterion(logits, labels)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(self.model.parameters(), max_norm=1.0)
            optimizer.step()
            total_loss += loss.item() * len(images)
        return total_loss / len(loader.dataset)

    def _validate(self, loader) -> tuple[float, float, float]:
        self.model.eval()
        total_loss = 0.0
        all_preds: list[int] = []
        all_labels: list[int] = []
        with torch.no_grad():
            for images, labels in tqdm(loader, desc="Val", leave=False):
                images, labels = images.to(self.device), labels.to(self.device)
                logits = self.model(images)
                loss = self.criterion(logits, labels)
                total_loss += loss.item() * len(images)
                preds = logits.argmax(dim=1)
                all_preds.extend(preds.cpu().numpy())
                all_labels.extend(labels.cpu().numpy())

        avg_loss = total_loss / len(loader.dataset)
        accuracy = float(np.mean(np.array(all_preds) == np.array(all_labels)))
        f1 = float(f1_score(all_labels, all_preds, average="macro", zero_division=0))
        return avg_loss, accuracy, f1
