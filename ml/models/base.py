import torch.nn as nn


def freeze_backbone(model: nn.Module, arch: str) -> None:
    """Freeze all layers except the classification head."""
    if arch == "resnet50":
        for name, param in model.named_parameters():
            if "fc" not in name:
                param.requires_grad = False
    elif arch == "efficientnet_b4":
        for name, param in model.named_parameters():
            if "classifier" not in name:
                param.requires_grad = False
    else:
        raise ValueError(f"Unknown arch: {arch!r}")


def unfreeze_all(model: nn.Module) -> None:
    """Unfreeze all model parameters for full fine-tuning."""
    for param in model.parameters():
        param.requires_grad = True


def get_param_groups(
    model: nn.Module,
    arch: str,
    backbone_lr: float = 1e-4,
    head_lr: float = 1e-3,
) -> list[dict]:
    """Return separate param groups for backbone and head to allow different LRs."""
    if arch == "resnet50":
        backbone = [p for n, p in model.named_parameters() if "fc" not in n]
        head = [p for n, p in model.named_parameters() if "fc" in n]
    elif arch == "efficientnet_b4":
        backbone = [p for n, p in model.named_parameters() if "classifier" not in n]
        head = [p for n, p in model.named_parameters() if "classifier" in n]
    else:
        raise ValueError(f"Unknown arch: {arch!r}")

    return [
        {"params": backbone, "lr": backbone_lr, "weight_decay": 1e-4},
        {"params": head, "lr": head_lr},
    ]
