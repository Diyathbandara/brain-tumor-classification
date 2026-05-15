from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Model
    MODEL_ARCH: Literal["resnet50", "efficientnet_b4"] = "efficientnet_b4"
    MODEL_CHECKPOINT_PATH: str = "ml/checkpoints/best_model.pth"
    DEVICE: str = "cpu"
    NUM_CLASSES: int = 4

    # RAG
    RAG_ENABLED: bool = True
    LLM_PROVIDER: Literal["anthropic", "openai", "ollama"] = "anthropic"
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-sonnet-4-6"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o"
    OLLAMA_MODEL: str = "llama3.2"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    VECTORSTORE_PATH: str = "rag_data/vectorstore"
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"
    TOP_K_CHUNKS: int = 5
    MAX_EXPLANATION_TOKENS: int = 600

    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    LOG_LEVEL: str = "info"
    MAX_UPLOAD_SIZE_MB: int = 10
    ALLOWED_EXTENSIONS: str = "jpg,jpeg,png,dcm"
    VERSION: str = "1.0.0"

    # Data paths
    DATA_PROCESSED_DIR: str = "data/processed"
    SAMPLES_DIR: str = "data/samples"


settings = Settings()
