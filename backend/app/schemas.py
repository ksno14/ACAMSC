"""Modelos de request/response (Pydantic) que comparten backend y frontend.

El frontend (src/components/Report.jsx) espera exactamente esta forma.
Si cambian un campo aquí, actualicen también el componente.
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field


class Classification(str, Enum):
    """Clasificación orientativa según el ángulo de Cobb principal."""

    normal = "normal"  # < 10°: no se considera escoliosis
    leve = "leve"  # 10° – 25°
    moderada = "moderada"  # 25° – 40°
    severa = "severa"  # > 40°


CLASSIFICATION_LABELS: dict[Classification, str] = {
    Classification.normal: "Sin escoliosis",
    Classification.leve: "Escoliosis leve",
    Classification.moderada: "Escoliosis moderada",
    Classification.severa: "Escoliosis severa",
}


def classify(angle: float) -> Classification:
    """Mismos límites que el notebook: [10, 25] leve, (25, 40] moderada, > 40 severa."""
    if angle < 10:
        return Classification.normal
    if angle <= 25:
        return Classification.leve
    if angle <= 40:
        return Classification.moderada
    return Classification.severa


Corner = Literal["TL", "TR", "BR", "BL"]


class Landmark(BaseModel):
    """Un punto detectado, en píxeles de la imagen original (origen arriba a la izquierda)."""

    x: float
    y: float
    vertebra: int | None = Field(
        default=None, description="Número de vértebra (1 = la más alta), si se conoce."
    )
    corner: Corner | None = Field(
        default=None,
        description="Esquina de la vértebra: TL, TR (platillo superior), BR, BL (platillo inferior).",
    )


class Curve(BaseModel):
    """Una curva detectada: sus dos vértebras límite y su ángulo de Cobb."""

    upper_vertebra: str
    lower_vertebra: str
    upper_index: int = Field(description="Número de la vértebra límite superior (coincide con Landmark.vertebra).")
    lower_index: int = Field(description="Número de la vértebra límite inferior.")
    angle: float
    is_main: bool = False


class CobbResult(BaseModel):
    """Respuesta de POST /api/cobb/analyze."""

    cobb_angle: float = Field(description="Ángulo de Cobb de la curva principal, en grados.")
    classification: Classification
    classification_label: str
    upper_vertebra: str | None = None
    lower_vertebra: str | None = None
    landmarks: list[Landmark] = Field(default_factory=list)
    curves: list[Curve] = Field(default_factory=list)
    vertebrae_detected: int | None = None
    image_width: int
    image_height: int
    mock: bool = False
    warnings: list[str] = Field(default_factory=list)
    analyzed_at: datetime
    preview_image: str | None = Field(
        default=None,
        description="Vista previa PNG (data URL) generada en el servidor; solo para archivos DICOM.",
    )


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    mock: bool
    model_loaded: bool
    max_upload_mb: int
    dicom_supported: bool
