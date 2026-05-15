from fastapi import APIRouter, Request

from app.config import settings
from app.models.response import HealthResponse

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health_check(request: Request) -> HealthResponse:
    model_loaded = (
        hasattr(request.app.state, "classifier")
        and request.app.state.classifier is not None
    )
    return HealthResponse(
        status="ok",
        model_loaded=model_loaded,
        model_arch=settings.MODEL_ARCH,
        rag_enabled=settings.RAG_ENABLED,
        version=settings.VERSION,
    )
