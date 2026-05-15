import numpy as np
import torch
from pytorch_grad_cam import GradCAM
from pytorch_grad_cam.utils.model_targets import ClassifierOutputTarget


def generate_heatmap(
    model: torch.nn.Module,
    image_tensor: torch.Tensor,
    arch: str,
    predicted_class: int,
) -> np.ndarray:
    """
    Run Grad-CAM for the predicted class.

    Returns:
        grayscale_cam: shape (224, 224), float32, values in [0.0, 1.0]
    """
    if arch == "resnet50":
        target_layers = [model.layer4[-1]]
    elif arch == "efficientnet_b4":
        target_layers = [model.features[-1]]
    else:
        raise ValueError(f"Unknown arch for Grad-CAM: {arch!r}")

    cam = GradCAM(model=model, target_layers=target_layers)
    targets = [ClassifierOutputTarget(predicted_class)]
    grayscale_cam = cam(input_tensor=image_tensor, targets=targets)
    return grayscale_cam[0]  # (224, 224), float32, [0, 1]
