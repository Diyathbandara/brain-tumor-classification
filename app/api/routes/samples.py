from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.config import settings

router = APIRouter()

_SAMPLE_MANIFEST = [
    {"class": "glioma",      "filename": "sample_glioma.jpg"},
    {"class": "meningioma",  "filename": "sample_meningioma.jpg"},
    {"class": "pituitary",   "filename": "sample_pituitary.jpg"},
    {"class": "no_tumour",   "filename": "sample_no_tumour.jpg"},
]


@router.get("/samples")
async def list_samples():
    return {"samples": _SAMPLE_MANIFEST}


@router.get("/samples/{filename}")
async def get_sample(filename: str):
    # Strip directory components to prevent path traversal
    safe_name = Path(filename).name
    path = Path(settings.SAMPLES_DIR) / safe_name
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=404, detail="Sample not found")
    return FileResponse(str(path))
