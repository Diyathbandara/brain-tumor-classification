from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import classify, explain, health, samples
from app.config import settings
from app.core.classifier import Classifier
from app.utils.exceptions import register_exception_handlers
from app.utils.logger import get_logger

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up Brain Tumour Classification API")
    app.state.classifier = Classifier(
        checkpoint_path=settings.MODEL_CHECKPOINT_PATH,
        arch=settings.MODEL_ARCH,
        device=settings.DEVICE,
    )
    logger.info(f"Model loaded: arch={settings.MODEL_ARCH} device={settings.DEVICE}")
    yield
    logger.info("Shutting down")


app = FastAPI(
    title="Brain Tumour Classification API",
    version=settings.VERSION,
    description=(
        "Classifies brain MRI scans into glioma, meningioma, pituitary, or no_tumour "
        "with Grad-CAM explainability and optional RAG-based clinical explanations."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)

app.include_router(health.router, tags=["Health"])
app.include_router(classify.router, tags=["Classification"])
app.include_router(explain.router, tags=["RAG Explanation"])
app.include_router(samples.router, tags=["Samples"])
