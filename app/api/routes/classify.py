import time

from fastapi import APIRouter, Depends, File, UploadFile

from app.api.dependencies import get_classifier
from app.config import settings
from app.core.classifier import Classifier
from app.core.gradcam import generate_heatmap
from app.core.postprocessor import overlay_and_encode
from app.core.preprocessor import preprocess_image_bytes
from app.models.response import ClassificationResponse
from app.utils.exceptions import FileTooLargeError, UnsupportedFileTypeError
from app.utils.logger import get_logger

router = APIRouter()
logger = get_logger(__name__)

_ALLOWED_EXTENSIONS = set(settings.ALLOWED_EXTENSIONS.split(","))
_MAX_BYTES = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024


@router.post("/classify", response_model=ClassificationResponse)
async def classify_image(
    file: UploadFile = File(...),
    classifier: Classifier = Depends(get_classifier),
) -> ClassificationResponse:
    start = time.time()

    filename = file.filename or ""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in _ALLOWED_EXTENSIONS:
        raise UnsupportedFileTypeError(ext)

    image_bytes = await file.read()
    if len(image_bytes) > _MAX_BYTES:
        raise FileTooLargeError(len(image_bytes), _MAX_BYTES)

    image_tensor, original_np = preprocess_image_bytes(image_bytes, ext)
    prediction, confidence, all_scores = classifier.predict(image_tensor)

    predicted_idx = classifier.class_to_idx[prediction]
    grayscale_cam = generate_heatmap(classifier.model, image_tensor, settings.MODEL_ARCH, predicted_idx)
    heatmap_b64 = overlay_and_encode(original_np, grayscale_cam)

    elapsed_ms = int((time.time() - start) * 1000)
    logger.info(
        f"classify: size={len(image_bytes)}B prediction={prediction} "
        f"confidence={confidence:.4f} time_ms={elapsed_ms}"
    )

    return ClassificationResponse(
        prediction=prediction,
        confidence=round(confidence, 4),
        all_scores={k: round(v, 4) for k, v in all_scores.items()},
        heatmap_base64=heatmap_b64,
        is_tumour=(prediction != "no_tumour"),
        processing_time_ms=elapsed_ms,
    )
