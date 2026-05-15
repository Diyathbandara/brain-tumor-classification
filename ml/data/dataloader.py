import os
import platform
from collections import Counter

import torch
from torch.utils.data import DataLoader, WeightedRandomSampler, random_split

from ml.data.augment import get_train_transform, get_val_test_transform
from ml.data.dataset import BrainTumourDataset

# Windows multiprocessing with DataLoader requires num_workers=0
_NUM_WORKERS = 0 if platform.system() == "Windows" else 4


def make_weighted_sampler(dataset: BrainTumourDataset) -> WeightedRandomSampler:
    class_counts = Counter(dataset.labels)
    weights = [1.0 / class_counts[label] for label in dataset.labels]
    return WeightedRandomSampler(weights, num_samples=len(weights), replacement=True)


def build_dataloaders(
    processed_dir: str,
    batch_size: int = 32,
    num_workers: int = _NUM_WORKERS,
    use_weighted_sampler: bool = True,
    val_split: float = 0.15,
) -> dict[str, DataLoader]:
    pin = torch.cuda.is_available()
    num_workers = 0 if platform.system() == "Windows" else num_workers

    val_dir = os.path.join(processed_dir, "val")
    test_dir = os.path.join(processed_dir, "test")
    train_dir = os.path.join(processed_dir, "train")

    # Build test dataset (Testing/ -> test/ after preprocessing)
    test_ds = BrainTumourDataset(test_dir, transform=get_val_test_transform())

    # If a val split already exists on disk, use it; otherwise carve one out of train
    if os.path.isdir(val_dir) and len(BrainTumourDataset(val_dir)) > 0:
        train_ds = BrainTumourDataset(train_dir, transform=get_train_transform())
        val_ds = BrainTumourDataset(val_dir, transform=get_val_test_transform())
    else:
        # The Kaggle dataset only has Training/ and Testing/ -- split train 85/15
        full_ds = BrainTumourDataset(train_dir, transform=get_train_transform())
        n_val = max(1, int(len(full_ds) * val_split))
        n_train = len(full_ds) - n_val
        train_ds, val_ds_raw = random_split(
            full_ds,
            [n_train, n_val],
            generator=torch.Generator().manual_seed(42),
        )
        # Val set should use val/test transforms, not augmentation
        # Wrap with a thin adapter that swaps the transform
        val_ds = _TransformOverride(val_ds_raw, get_val_test_transform())

    sampler = (
        make_weighted_sampler(train_ds)
        if use_weighted_sampler and hasattr(train_ds, "labels")
        else None
    )
    shuffle_train = sampler is None

    return {
        "train": DataLoader(
            train_ds,
            batch_size=batch_size,
            sampler=sampler,
            shuffle=shuffle_train,
            num_workers=num_workers,
            pin_memory=pin,
        ),
        "val": DataLoader(
            val_ds,
            batch_size=batch_size,
            shuffle=False,
            num_workers=num_workers,
            pin_memory=pin,
        ),
        "test": DataLoader(
            test_ds,
            batch_size=batch_size,
            shuffle=False,
            num_workers=num_workers,
            pin_memory=pin,
        ),
    }


class _TransformOverride(torch.utils.data.Dataset):
    """Wraps a Subset and applies a different transform (for val split)."""

    def __init__(self, subset, transform):
        self.subset = subset
        self.transform = transform
        # Expose labels for compatibility
        base = subset.dataset
        if hasattr(base, "labels"):
            self.labels = [base.labels[i] for i in subset.indices]

    def __len__(self):
        return len(self.subset)

    def __getitem__(self, idx):
        img_path, label = self.subset.dataset.samples[self.subset.indices[idx]]
        from PIL import Image
        import numpy as np

        image = Image.open(img_path).convert("RGB")
        img_np = np.array(image)
        img_tensor = self.transform(image=img_np)["image"]
        return img_tensor, label
