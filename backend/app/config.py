"""Configuración de la aplicación, leída de variables de entorno.

Variables disponibles (todas opcionales):

- USE_MOCK        "false" usa el modelo real (si no carga, /api/cobb/analyze responde
                  HTTP 503); "true" devuelve resultados simulados marcados con
                  "mock": true. Sin definir: modelo real si existen los pesos, si no
                  resultados simulados.
- MAX_UPLOAD_MB   Tamaño máximo de la imagen subida, en MB (por defecto 10).
- MODEL_WEIGHTS   Ruta a los pesos .pt de YOLO (por defecto backend/models/best.pt).
- CORS_ORIGINS    Orígenes permitidos en desarrollo, separados por coma
                  (por defecto http://localhost:5173,http://127.0.0.1:5173).
- FRONTEND_DIST   Carpeta del build de React (por defecto frontend/dist).
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BACKEND_DIR.parent


def _env_bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "y", "si", "sí", "on"}


def _env_path(name: str, default: Path) -> Path:
    value = os.getenv(name)
    return Path(value).expanduser().resolve() if value else default


@dataclass(frozen=True)
class Settings:
    use_mock: bool
    max_upload_mb: int
    models_dir: Path
    model_weights: Path
    frontend_dist: Path
    cors_origins: list[str]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


def load_settings() -> Settings:
    models_dir = BACKEND_DIR / "models"
    weights = _env_path("MODEL_WEIGHTS", models_dir / "best.pt")
    origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    return Settings(
        use_mock=_env_bool("USE_MOCK", not weights.is_file()),
        max_upload_mb=int(os.getenv("MAX_UPLOAD_MB", "10")),
        models_dir=models_dir,
        model_weights=weights,
        frontend_dist=_env_path("FRONTEND_DIST", PROJECT_DIR / "frontend" / "dist"),
        cors_origins=[o.strip() for o in origins.split(",") if o.strip()],
    )


settings = load_settings()
