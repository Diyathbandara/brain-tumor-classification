import numpy as np
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from unittest.mock import MagicMock, patch

import torch


@pytest.fixture
def mock_app(mock_classifier):
    from app.main import app

    app.state.classifier = mock_classifier

    with patch("app.api.routes.classify.preprocess_image_bytes") as mock_pre, \
         patch("app.api.routes.classify.generate_heatmap") as mock_cam, \
         patch("app.api.routes.classify.overlay_and_encode") as mock_post:

        mock_pre.return_value = (
            torch.zeros(1, 3, 224, 224),
            np.zeros((224, 224, 3), dtype=np.float32),
        )
        mock_cam.return_value = np.zeros((224, 224), dtype=np.float32)
        mock_post.return_value = "base64encodedstring"

        yield app


@pytest.mark.asyncio
async def test_health_returns_ok(mock_app):
    async with AsyncClient(transport=ASGITransport(app=mock_app), base_url="http://test") as client:
        resp = await client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "model_loaded" in data
    assert "model_arch" in data
    assert "rag_enabled" in data
    assert "version" in data


@pytest.mark.asyncio
async def test_samples_list(mock_app):
    async with AsyncClient(transport=ASGITransport(app=mock_app), base_url="http://test") as client:
        resp = await client.get("/samples")
    assert resp.status_code == 200
    data = resp.json()
    assert "samples" in data
    assert len(data["samples"]) == 4


@pytest.mark.asyncio
async def test_classify_returns_all_fields(mock_app, sample_jpeg_bytes):
    async with AsyncClient(transport=ASGITransport(app=mock_app), base_url="http://test") as client:
        resp = await client.post(
            "/classify",
            files={"file": ("scan.jpg", sample_jpeg_bytes, "image/jpeg")},
        )
    assert resp.status_code == 200
    data = resp.json()
    assert "prediction" in data
    assert "confidence" in data
    assert "all_scores" in data
    assert "heatmap_base64" in data
    assert "is_tumour" in data
    assert "processing_time_ms" in data
    assert data["prediction"] in ["glioma", "meningioma", "pituitary", "no_tumour"]
    assert 0.0 <= data["confidence"] <= 1.0
    assert len(data["all_scores"]) == 4


@pytest.mark.asyncio
async def test_classify_unsupported_extension(mock_app):
    async with AsyncClient(transport=ASGITransport(app=mock_app), base_url="http://test") as client:
        resp = await client.post(
            "/classify",
            files={"file": ("scan.bmp", b"fake", "image/bmp")},
        )
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_classify_file_too_large(mock_app):
    big_file = b"x" * (11 * 1024 * 1024)  # 11 MB — over the 10 MB limit
    async with AsyncClient(transport=ASGITransport(app=mock_app), base_url="http://test") as client:
        resp = await client.post(
            "/classify",
            files={"file": ("scan.jpg", big_file, "image/jpeg")},
        )
    assert resp.status_code == 400
