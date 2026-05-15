import numpy as np
import torch

from app.core.preprocessor import preprocess_image_bytes


def test_jpeg_output_shapes(sample_jpeg_bytes):
    tensor, original_np = preprocess_image_bytes(sample_jpeg_bytes, "jpg")
    assert tensor.shape == (1, 3, 224, 224)
    assert original_np.shape == (224, 224, 3)


def test_png_output_shapes(sample_png_bytes):
    tensor, original_np = preprocess_image_bytes(sample_png_bytes, "png")
    assert tensor.shape == (1, 3, 224, 224)
    assert original_np.shape == (224, 224, 3)


def test_original_np_range(sample_jpeg_bytes):
    _, original_np = preprocess_image_bytes(sample_jpeg_bytes, "jpg")
    assert original_np.dtype == np.float32
    assert original_np.min() >= 0.0
    assert original_np.max() <= 1.0


def test_tensor_dtype(sample_jpeg_bytes):
    tensor, _ = preprocess_image_bytes(sample_jpeg_bytes, "jpg")
    assert tensor.dtype == torch.float32


def test_jpeg_and_jpg_extensions_equivalent(sample_jpeg_bytes):
    t1, _ = preprocess_image_bytes(sample_jpeg_bytes, "jpg")
    t2, _ = preprocess_image_bytes(sample_jpeg_bytes, "jpeg")
    assert t1.shape == t2.shape
