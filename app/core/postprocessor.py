import base64
import io

import numpy as np
from PIL import Image
from pytorch_grad_cam.utils.image import show_cam_on_image


def overlay_and_encode(original_np: np.ndarray, grayscale_cam: np.ndarray) -> str:
    """
    Blend original MRI with Grad-CAM heatmap and return a base64-encoded PNG.

    Args:
        original_np:   float32 array (224, 224, 3) in [0, 1]
        grayscale_cam: float32 array (224, 224) in [0, 1]

    Returns:
        Base64-encoded PNG string of the overlay image.
    """
    overlay = show_cam_on_image(original_np, grayscale_cam, use_rgb=True)  # uint8 (H, W, 3)
    pil_img = Image.fromarray(overlay)
    buffer = io.BytesIO()
    pil_img.save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode("utf-8")
