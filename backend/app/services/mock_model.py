"""Modo simulado (USE_MOCK=true): genera un resultado de ejemplo coherente.

No usa ningún modelo. Construye una columna sintética de 17 vértebras con una
curva en "C" o en "S", calcula sus esquinas con la misma geometría que
`landmarks()` del notebook y pasa por `build_result`, igual que lo hará el
modelo real. El resultado depende del contenido de la imagen (misma imagen ->
mismo resultado) y siempre lleva "mock": true.
"""

from __future__ import annotations

import hashlib
import math
import random

from app.schemas import CobbResult
from app.services.result_builder import build_result

N_VERTEBRAE = 17  # T1–L5


def _corners(cx: float, cy: float, w: float, h: float, tilt_deg: float) -> list[tuple[float, float]]:
    """Esquinas TL, TR, BR, BL de una vértebra rotada (misma fórmula que landmarks())."""
    a = math.radians(tilt_deg)
    n = (math.cos(a), -math.sin(a))  # dirección del platillo
    t = (math.sin(a), math.cos(a))  # dirección de la columna
    local = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    return [(cx + lx * n[0] + ly * t[0], cy + lx * n[1] + ly * t[1]) for lx, ly in local]


def mock_predict(data: bytes, width: int, height: int) -> CobbResult:
    rng = random.Random(int.from_bytes(hashlib.sha256(data).digest()[:8], "big"))
    n = N_VERTEBRAE

    # Curva principal entre las vértebras a y b; curva secundaria opcional entre b y c.
    theta = rng.uniform(8, 52)
    sign = rng.choice((-1, 1))
    a = rng.randint(1, 3)
    b = rng.randint(a + 6, a + 8)
    c = rng.randint(b + 4, n - 1) if rng.random() < 0.5 and b + 4 <= n - 1 else None
    theta2 = theta * rng.uniform(0.35, 0.7) if c is not None else 0.0

    def tilt(i: int) -> float:
        if i <= b:
            s = min(max((i - a) / (b - a), 0.0), 1.0)
            return sign * theta / 2 * math.cos(math.pi * s)
        if c is None:
            return -sign * theta / 2
        s = min((i - b) / (c - b), 1.0)
        return -sign * theta / 2 + sign * theta2 * (1 - math.cos(math.pi * s)) / 2

    tilts = [tilt(i) for i in range(n)]

    # Centros: la columna avanza hacia abajo y se desplaza según la inclinación.
    top, bottom = 0.10 * height, 0.82 * height
    pitch = (bottom - top) / (n - 1)
    xs = [0.0]
    for i in range(n - 1):
        mid = math.radians((tilts[i] + tilts[i + 1]) / 2)
        xs.append(xs[-1] + pitch * math.tan(mid))
    shift = width / 2 + rng.uniform(-0.03, 0.03) * width - sum(xs) / n
    centers = [(x + shift, top + i * pitch) for i, x in enumerate(xs)]

    corners = []
    for i, (cx, cy) in enumerate(centers):
        scale = 0.8 + 0.4 * i / (n - 1)  # las vértebras lumbares son más grandes
        h = pitch * 0.62 * scale
        w = min(h * 1.6, 0.18 * width)
        corners.append(_corners(cx, cy, w, h, tilts[i]))

    curves = [(a + 1, b + 1, abs(tilts[b] - tilts[a]))]
    if c is not None:
        curves.append((b + 1, c + 1, abs(tilts[c] - tilts[b])))

    return build_result(
        corners=corners,
        curves=curves,
        image_width=width,
        image_height=height,
        mock=True,
    )
