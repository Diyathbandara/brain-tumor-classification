from pathlib import Path

import torch
import torch.nn.functional as F

from app.utils.logger import get_logger

logger = get_logger(__name__)

CLASSES = ["glioma", "meningioma", "no_tumour", "pituitary"]


class Classifier:
    def __init__(self, checkpoint_path: str, arch: str, device: str):
        self.arch = arch
        self.class_to_idx = {c: i for i, c in enumerate(CLASSES)}
        self.idx_to_class = {i: c for i, c in enumerate(CLASSES)}
        # Fall back to CPU if requested device is not available
        if device == "cuda" and not torch.cuda.is_available():
            logger.warning("CUDA requested but not available; falling back to CPU")
            device = "cpu"
        self.device = torch.device(device)
        self.model = self._load_model(checkpoint_path)

    def _load_model(self, checkpoint_path: str) -> torch.nn.Module:
        if self.arch == "resnet50":
            from ml.models.resnet50 import build_resnet50

            model = build_resnet50(num_classes=len(CLASSES), pretrained=False)
        elif self.arch == "efficientnet_b4":
            from ml.models.efficientnet import build_efficientnet_b4

            model = build_efficientnet_b4(num_classes=len(CLASSES), pretrained=False)
        else:
            raise ValueError(f"Unknown arch: {self.arch!r}")

        path = Path(checkpoint_path)
        if path.exists():
            state = torch.load(str(path), map_location=self.device, weights_only=False)
            if isinstance(state, dict) and "model_state_dict" in state:
                state = state["model_state_dict"]
            model.load_state_dict(state)
            logger.info(f"Loaded checkpoint from {path}")
        else:
            logger.warning(f"Checkpoint not found at {path}; using random weights")

        model.to(self.device)
        model.eval()
        return model

    def predict(
        self, image_tensor: torch.Tensor
    ) -> tuple[str, float, dict[str, float]]:
        image_tensor = image_tensor.to(self.device)
        with torch.no_grad():
            logits = self.model(image_tensor)
            probs = F.softmax(logits, dim=1)[0]

        scores = {self.idx_to_class[i]: float(probs[i]) for i in range(len(CLASSES))}
        prediction = max(scores, key=scores.__getitem__)
        confidence = scores[prediction]
        return prediction, confidence, scores
