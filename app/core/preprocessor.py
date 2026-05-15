import io

import numpy as np
import torch
from PIL import Image
from torchvision import transforms

IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]
IMG_SIZE = 224

_transform = transforms.Compose(
    [
        transforms.ToTensor(),
        transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ]
)


def preprocess_image_bytes(
    image_bytes: bytes, ext: str
) -> tuple[torch.Tensor, np.ndarray]:
    """
    Preprocess raw image bytes into a normalised tensor and a float32 overlay array.

    Returns:
        image_tensor: shape (1, 3, 224, 224), normalised with ImageNet stats
        original_np:  shape (224, 224, 3), float32 in [0, 1] for Grad-CAM overlay
    """
    if ext == "dcm":
        pil_image = _load_dicom(image_bytes)
    else:
        pil_image = Image.open(io.BytesIO(image_bytes))

    pil_image = pil_image.convert("RGB")
    pil_image = pil_image.resize((IMG_SIZE, IMG_SIZE), Image.Resampling.LANCZOS)

    original_np = (
        np.array(pil_image, dtype=np.float32) / 255.0
    )  # (224, 224, 3) in [0, 1]
    image_tensor = _transform(pil_image).unsqueeze(0)  # (1, 3, 224, 224)

    return image_tensor, original_np


def _load_dicom(image_bytes: bytes) -> Image.Image:
    import pydicom

    ds = pydicom.dcmread(io.BytesIO(image_bytes))
    pixel_array = ds.pixel_array.astype(np.float32)
    pixel_min, pixel_max = pixel_array.min(), pixel_array.max()
    if pixel_max > pixel_min:
        pixel_array = (pixel_array - pixel_min) / (pixel_max - pixel_min) * 255.0
    return Image.fromarray(pixel_array.astype(np.uint8))
