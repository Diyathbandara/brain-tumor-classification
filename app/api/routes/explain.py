from fastapi import APIRouter

from app.models.request import ExplainRequest
from app.models.response import ExplainResponse
from app.rag.generator import generate_explanation
from app.rag.retriever import retrieve_chunks
from app.utils.logger import get_logger

router = APIRouter()
logger = get_logger(__name__)


@router.post("/explain", response_model=ExplainResponse)
async def explain_prediction(body: ExplainRequest) -> ExplainResponse:
    chunks = retrieve_chunks(body.prediction)
    result = generate_explanation(body.prediction, body.confidence, chunks)
    logger.info(f"explain: prediction={body.prediction} confidence={body.confidence:.4f}")
    return ExplainResponse(**result)
