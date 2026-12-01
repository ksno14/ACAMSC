"""Convierte la salida "cruda" del pipeline del notebook en un CobbResult.

El notebook produce:
  - L:   array (N, 4, 2) con las 4 esquinas (TL, TR, BR, BL) de cada vértebra,
         devuelto por `landmarks(b)`.
  - res: lista [(vertebra_superior, vertebra_inferior, angulo)] devuelta por
         `cobb_angle()` (vértebras numeradas desde 1, de arriba hacia abajo).

Tanto el modelo real (cobb_model.py) como el modo simulado (mock_model.py)
pasan por esta función, así el frontend recibe siempre el mismo formato.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from datetime import datetime, timezone

from app.schemas import CLASSIFICATION_LABELS, CobbResult, Curve, Landmark, classify

CORNERS = ("TL", "TR", "BR", "BL")


def vertebra_label(index: int) -> str:
    """Nombre que se muestra para la vértebra `index` (1 = la más alta).

    El detector no identifica el nivel anatómico (T1, L3, ...), solo el orden.
    Si más adelante el modelo lo entrega, cambien esta función.
    """
    return f"V{index}"


def build_result(
    *,
    corners: Iterable[Sequence[Sequence[float]]],
    curves: Iterable[Sequence[float]],
    image_width: int,
    image_height: int,
    mock: bool,
    warnings: Iterable[str] = (),
) -> CobbResult:
    corner_list = [[(float(p[0]), float(p[1])) for p in quad] for quad in corners]
    curve_list = [(int(c[0]), int(c[1]), round(float(c[2]), 1)) for c in curves]

    landmarks = [
        Landmark(x=round(x, 1), y=round(y, 1), vertebra=i, corner=name)
        for i, quad in enumerate(corner_list, start=1)
        for name, (x, y) in zip(CORNERS, quad)
    ]

    main = max(curve_list, key=lambda c: c[2], default=None)
    out_curves = [
        Curve(
            upper_vertebra=vertebra_label(p),
            lower_vertebra=vertebra_label(q),
            upper_index=p,
            lower_index=q,
            angle=angle,
            is_main=(p, q, angle) == main,
        )
        for p, q, angle in curve_list
    ]

    angle = main[2] if main else 0.0
    classification = classify(angle)
    return CobbResult(
        cobb_angle=angle,
        classification=classification,
        classification_label=CLASSIFICATION_LABELS[classification],
        upper_vertebra=vertebra_label(main[0]) if main else None,
        lower_vertebra=vertebra_label(main[1]) if main else None,
        landmarks=landmarks,
        curves=out_curves,
        vertebrae_detected=len(corner_list),
        image_width=int(image_width),
        image_height=int(image_height),
        mock=mock,
        warnings=list(warnings),
        analyzed_at=datetime.now(timezone.utc),
    )
