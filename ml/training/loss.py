import torch
import torch.nn as nn


class LabelSmoothingCrossEntropy(nn.Module):
    """Cross-entropy loss with label smoothing (smoothing=0.1 as per project spec)."""

    def __init__(self, smoothing: float = 0.1, num_classes: int = 4):
        super().__init__()
        self.smoothing = smoothing
        self.num_classes = num_classes

    def forward(self, logits: torch.Tensor, targets: torch.Tensor) -> torch.Tensor:
        log_probs = nn.functional.log_softmax(logits, dim=-1)
        with torch.no_grad():
            smooth_targets = torch.full_like(log_probs, self.smoothing / (self.num_classes - 1))
            smooth_targets.scatter_(1, targets.unsqueeze(1), 1.0 - self.smoothing)
        return -(smooth_targets * log_probs).sum(dim=-1).mean()
