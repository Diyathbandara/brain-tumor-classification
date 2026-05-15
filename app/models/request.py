from pydantic import BaseModel, Field


class ExplainRequest(BaseModel):
    prediction: str = Field(..., description="Tumour class label returned by /classify")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Confidence score from /classify")
