from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "NDMA-ISRO DRISHTI Disaster Assessment System"
    APP_VERSION: str = "1.0.0"
    APP_ENV: str = "development"
    SECRET_KEY: str = "drishti-dev-secret-change-in-production-2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    DATABASE_URL: str = "postgresql+psycopg://drishti:drishti_secret@localhost:5432/disaster_gis"
    ALLOW_IN_MEMORY_DB_FALLBACK: bool = True

    YOLO_MODEL_PATH: str = ""
    FORCE_DEMO_AI_MODE: bool = True
    CONFIDENCE_THRESHOLD: float = 0.35

    BASE_DIR: Path = Path(__file__).resolve().parent.parent
    UPLOAD_DIR: Path = Path(__file__).resolve().parent.parent / "storage" / "uploads"
    ANNOTATED_DIR: Path = Path(__file__).resolve().parent.parent / "storage" / "annotated"
    REPORT_DIR: Path = Path(__file__).resolve().parent.parent / "storage" / "reports"
    SAMPLE_DATA_DIR: Path = Path(__file__).resolve().parent.parent.parent / "sample_data"
    MAX_UPLOAD_MB: int = 200

    PRIVACY_COORDINATE_PRECISION_PUBLIC: int = 2
    ENABLE_PII_REDACTION_DEFAULT: bool = True
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.ANNOTATED_DIR.mkdir(parents=True, exist_ok=True)
settings.REPORT_DIR.mkdir(parents=True, exist_ok=True)
