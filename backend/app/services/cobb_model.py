"""Modelo ACAMSC v1 (ACAMSC.ipynb): YOLO26s detecta las vértebras y el ángulo de Cobb
se calcula con la inclinación de la columna en cada vértebra.

Pipeline, igual que en el notebook:
  1. `_detect()`     = `detect()`      cajas de vértebras + limpieza (tamaño, curva, duplicados)
  2. `_landmarks()`  = `landmarks()`   4 esquinas rotadas (TL, TR, BR, BL) e inclinación de cada vértebra
  3. `_curves()`     = `curves()`      zigzag O(n) sobre el perfil de inclinación (umbral THR)
  4. `predict()`     = `cobb_angle()`  curvas entre pivotes consecutivos -> CobbResult

Pesos: `ACAMSC/runs/vertebra_s_640/weights/best.pt` (Google Drive) copiado a
`backend/models/best.pt`, o la ruta de la variable MODEL_WEIGHTS.
"""

from __future__ import annotations

import logging
import threading

import numpy as np
from PIL import Image

from app.config import settings
from app.schemas import CobbResult
from app.services.result_builder import build_result

logger = logging.getLogger("acamsc.model")

# Parámetros del notebook v1.
CONF = 0.3      # confianza mínima (la curva F1 es casi plana entre 0.2 y 0.6)
IMGSZ = 640     # tamaño de entrada usado en el entrenamiento
W = 2           # semiventana de centros vecinos para estimar la inclinación
THR = 10        # oscilación mínima (°) para reportar una curva
MIN_VERTEBRAE = 5

_model = None
_lock = threading.Lock()   # YOLO no es seguro para predicciones simultáneas


class ModelNotConnectedError(RuntimeError):
    """Pesos no disponibles o dependencias sin instalar. El router responde HTTP 503."""


def is_model_loaded() -> bool:
    return _model is not None


def load_model() -> None:
    """Carga los pesos una sola vez y hace una predicción de calentamiento."""
    global _model
    if _model is not None:
        return
    weights = settings.model_weights
    if not weights.is_file():
        raise ModelNotConnectedError(f"No se encontraron los pesos del modelo en {weights}")
    try:
        from ultralytics import YOLO
    except ImportError as exc:
        raise ModelNotConnectedError("Falta instalar ultralytics (pip install -r requirements.txt)") from exc
    try:
        model = YOLO(str(weights))
        model.predict(Image.new("RGB", (IMGSZ, IMGSZ)), imgsz=IMGSZ, verbose=False)   # calentamiento
    except Exception as exc:  # pesos corruptos o de otra versión de ultralytics
        raise ModelNotConnectedError(f"No se pudo cargar el modelo {weights}: {exc}") from exc
    _model = model
    logger.info("Modelo v1 cargado desde %s", weights)


def _ctr(b: np.ndarray) -> np.ndarray:
    """Centros (N, 2) de cajas x1, y1, x2, y2."""
    return np.column_stack([(b[:, 0] + b[:, 2]) / 2, (b[:, 1] + b[:, 3]) / 2])


def _detect(image: Image.Image) -> tuple[np.ndarray, list[str]]:
    """`detect()` del notebook: cajas (N, 5) x1, y1, x2, y2, conf de arriba hacia abajo, y avisos."""
    with _lock:
        r = _model.predict(image, conf=CONF, imgsz=IMGSZ, classes=[0], verbose=False)[0]
    b = np.hstack([r.boxes.xyxy.cpu().numpy(), r.boxes.conf.cpu().numpy()[:, None]])
    if len(b) == 0:
        return b, ["No se detectaron vértebras."]

    h = b[:, 3] - b[:, 1]                                                   # altura anormal
    b = b[(h > 0.5 * np.median(h)) & (h < 2 * np.median(h))]

    for _ in range(2):                                                      # lejos de la curva de la columna
        if len(b) < 6:
            break
        c, w = _ctr(b), np.median(b[:, 2] - b[:, 0])
        b = b[np.abs(c[:, 0] - np.polyval(np.polyfit(c[:, 1], c[:, 0], 3), c[:, 1])) <= 1.5 * w]

    b = b[np.argsort(_ctr(b)[:, 1])]                                        # de arriba hacia abajo
    cy, gap, keep = _ctr(b)[:, 1], 0.5 * np.median(b[:, 3] - b[:, 1]), [0]
    for i in range(1, len(b)):                                              # duplicados: la más confiable
        if cy[i] - cy[keep[-1]] < gap:
            if b[i, 4] > b[keep[-1], 4]:
                keep[-1] = i
        else:
            keep.append(i)
    b = b[keep]

    warnings = []
    if len(b) < 8:
        warnings.append("Se detectaron pocas vértebras. Verifiquen que sea una radiografía frontal completa de la columna.")
    if len(b) > 2:
        d = np.hypot(*np.diff(_ctr(b), axis=0).T)
        warnings += [f"Espacio grande entre V{i + 1} y V{i + 2}; puede faltar una vértebra."
                     for i in np.where(d > 1.8 * np.median(d))[0]]
    return b, warnings


def _landmarks(b: np.ndarray, w: int = W) -> tuple[np.ndarray, np.ndarray]:
    """`landmarks()` del notebook: esquinas (N, 4, 2: TL, TR, BR, BL) e inclinación en grados (N,)."""
    c = _ctr(b)
    a = np.array([np.arctan(np.polyfit(*c[max(0, i - w):i + w + 1, ::-1].T, 1)[0]) for i in range(len(c))])
    n, t = np.c_[np.cos(a), -np.sin(a)], np.c_[np.sin(a), np.cos(a)]      # dirección del platillo y de la columna
    loc = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]) * np.c_[b[:, 2] - b[:, 0], b[:, 3] - b[:, 1]][:, None] / 2
    return c[:, None] + loc[..., :1] * n[:, None] + loc[..., 1:] * t[:, None], np.degrees(a)


def _curves(t: np.ndarray, thr: float = THR) -> list[int]:
    """`curves()` del notebook: índices de las vértebras límite de cada curva con oscilación >= thr."""
    lo = hi = e = d = 0
    piv: list[int] = []
    for i in range(1, len(t)):
        if d == 0:
            if t[i] < t[lo]:
                lo = i
            if t[i] > t[hi]:
                hi = i
            if t[i] - t[lo] >= thr:
                piv, d, e = [lo], 1, i
            elif t[hi] - t[i] >= thr:
                piv, d, e = [hi], -1, i
        elif d * (t[i] - t[e]) > 0:
            e = i
        elif d * (t[e] - t[i]) >= thr:
            piv.append(e)
            d, e = -d, i
    return piv + [e] if d else []


def predict(image: Image.Image) -> CobbResult:
    """`cobb_angle()` del notebook: curvas [(vértebra superior, vértebra inferior, ángulo)], numeradas desde 1."""
    if _model is None:
        load_model()
    b, warnings = _detect(image)
    if len(b) < MIN_VERTEBRAE:
        return build_result(corners=[], curves=[], image_width=image.width, image_height=image.height, mock=False,
                            warnings=warnings + ["Muy pocas vértebras para estimar las curvas."])
    L, a = _landmarks(b)
    piv = _curves(a)
    res = [(p + 1, q + 1, abs(a[q] - a[p])) for p, q in zip(piv, piv[1:])]
    return build_result(corners=L, curves=res, image_width=image.width, image_height=image.height,
                        mock=False, warnings=warnings)
