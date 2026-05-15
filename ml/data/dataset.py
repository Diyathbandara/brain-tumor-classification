from pathlib import Path
from typing import Callable, Optional

import numpy as np
from PIL import Image
from torch.utils.data import Dataset

CLASSES = ["glioma", "meningioma", "no_tumour", "pituitary"]
CLASS_TO_IDX = {c: i for i, c in enumerate(CLASSES)}


class BrainTumourDataset(Dataset):
    def __init__(self, root_dir: str, transform: Optional[Callable] = None):
        self.root_dir = Path(root_dir)
        self.transform = transform
        self.samples: list[tuple[Path, int]] = []
        self.labels: list[int] = []

        for class_name in CLASSES:
            class_dir = self.root_dir / class_name
            if not class_dir.exists():
                continue
            for ext in ("*.png", "*.jpg", "*.jpeg"):
                for img_path in sorted(class_dir.glob(ext)):
                    label = CLASS_TO_IDX[class_name]
                    self.samples.append((img_path, label))
                    self.labels.append(label)

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int):
        img_path, label = self.samples[idx]
        image = Image.open(img_path).convert("RGB")

        if self.transform:
            img_np = np.array(image)
            augmented = self.transform(image=img_np)
            img_tensor = augmented["image"]
        else:
            from torchvision import transforms
            img_tensor = transforms.ToTensor()(image)

        return img_tensor, label
