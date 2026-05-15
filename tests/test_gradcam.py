import base64
import io

import numpy as np
from PIL import Image

from app.core.postprocessor import overlay_and_encode


def test_overlay_returns_base64_string():
    original_np = np.random.rand(224, 224, 3).astype(np.float32)
    grayscale_cam = np.random.rand(224, 224).astype(np.float32)
    result = overlay_and_encode(original_np, grayscale_cam)
    assert isinstance(result, str)
    assert len(result) > 0


def test_overlay_decodes_to_valid_png():
    original_np = np.random.rand(224, 224, 3).astype(np.float32)
    grayscale_cam = np.random.rand(224, 224).astype(np.float32)
    b64 = overlay_and_encode(original_np, grayscale_cam)
    decoded = base64.b64decode(b64)
    img = Image.open(io.BytesIO(decoded))
    assert img.size == (224, 224)
    assert img.mode == "RGB"


def test_overlay_pixel_values_in_uint8_range():
    original_np = np.random.rand(224, 224, 3).astype(np.float32)
    grayscale_cam = np.random.rand(224, 224).astype(np.float32)
    b64 = overlay_and_encode(original_np, grayscale_cam)
    decoded = base64.b64decode(b64)
    img = Image.open(io.BytesIO(decoded))
    arr = np.array(img)
    assert arr.min() >= 0
    assert arr.max() <= 255
