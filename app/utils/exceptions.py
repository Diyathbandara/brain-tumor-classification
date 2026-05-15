from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class UnsupportedFileTypeError(Exception):
    def __init__(self, ext: str):
        self.ext = ext


class FileTooLargeError(Exception):
    def __init__(self, size: int, max_size: int):
        self.size = size
        self.max_size = max_size


class ModelInferenceError(Exception):
    pass


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(UnsupportedFileTypeError)
    async def _unsupported(request: Request, exc: UnsupportedFileTypeError):
        return JSONResponse(
            status_code=400,
            content={"detail": f"Unsupported file type: .{exc.ext}. Allowed: jpg, jpeg, png, dcm"},
        )

    @app.exception_handler(FileTooLargeError)
    async def _too_large(request: Request, exc: FileTooLargeError):
        return JSONResponse(
            status_code=400,
            content={"detail": f"File too large: {exc.size} bytes. Maximum: {exc.max_size} bytes"},
        )

    @app.exception_handler(ModelInferenceError)
    async def _inference_error(request: Request, exc: ModelInferenceError):
        return JSONResponse(
            status_code=500,
            content={"detail": "Model inference failed. Please try again."},
        )
