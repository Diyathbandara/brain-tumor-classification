import torch
from torch.optim.lr_scheduler import CosineAnnealingLR, ReduceLROnPlateau


def build_scheduler(optimizer: torch.optim.Optimizer, name: str, total_epochs: int):
    if name == "cosine_annealing":
        return CosineAnnealingLR(optimizer, T_max=total_epochs, eta_min=1e-6)
    elif name == "reduce_on_plateau":
        return ReduceLROnPlateau(optimizer, mode="max", patience=3, factor=0.5)
    else:
        raise ValueError(f"Unknown scheduler: {name!r}")
