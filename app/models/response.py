from pydantic import BaseModel, Field


class ClassificationResponse(BaseModel):
    prediction: str
    confidence: float = Field(ge=0.0, le=1.0)
    all_scores: dict[str, float]
    heatmap_base64: str
    is_tumour: bool
    processing_time_ms: int


class ExplainResponse(BaseModel):
    explanation: str
    sources: list[dict]
    disclaimer: str


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_arch: str
    rag_enabled: bool
    version: str
