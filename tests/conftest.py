import io

import numpy as np
import pytest
from PIL import Image
from unittest.mock import MagicMock


@pytest.fixture
def sample_jpeg_bytes() -> bytes:
    img = Image.fromarray(np.random.randint(0, 255, (224, 224, 3), dtype=np.uint8))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


@pytest.fixture
def sample_png_bytes() -> bytes:
    img = Image.fromarray(np.random.randint(0, 255, (224, 224, 3), dtype=np.uint8))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture
def mock_classifier():
    clf = MagicMock()
    clf.predict.return_value = (
        "glioma",
        0.9431,
        {"glioma": 0.9431, "meningioma": 0.0312, "pituitary": 0.0198, "no_tumour": 0.0059},
    )
    clf.model = MagicMock()
    clf.class_to_idx = {"glioma": 0, "meningioma": 1, "no_tumour": 2, "pituitary": 3}
    return clf
