"""Validación y decodificación de la imagen subida (JPG, PNG y DICOM opcional)."""

from __future__ import annotations

import base64
import io
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, UnidentifiedImageError

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
DICOM_EXTENSIONS = {".dcm", ".dicom"}
ALLOWED_EXTENSIONS = IMAGE_EXTENSIONS | DICOM_EXTENSIONS

try:  # DICOM es opcional: si pydicom/numpy no están instalados, se rechaza con un mensaje claro.
    import numpy as np
    import pydicom

    DICOM_SUPPORTED = True
except ImportError:  # pragma: no cover
    DICOM_SUPPORTED = False


class ImageValidationError(ValueError):
    """Error de validación con un mensaje apto para mostrar al usuario y su código HTTP."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


@dataclass
class DecodedImage:
    image: Image.Image  # siempre en RGB, lista para el modelo
    width: int
    height: int
    is_dicom: bool
    preview_data_url: str | None = None  # solo para DICOM (el navegador no puede mostrarlo)


def _is_dicom(data: bytes, filename: str) -> bool:
    return Path(filename).suffix.lower() in DICOM_EXTENSIONS or data[128:132] == b"DICM"


def _decode_dicom(data: bytes) -> Image.Image:
    if not DICOM_SUPPORTED:
        raise ImageValidationError(
            "El servidor no tiene soporte DICOM instalado (pip install pydicom numpy).", 415
        )
    try:
        ds = pydicom.dcmread(io.BytesIO(data))
        pixels = ds.pixel_array.astype("float32")
    except Exception as exc:  # pydicom lanza varios tipos de error
        raise ImageValidationError(f"No se pudo leer el archivo DICOM: {exc}", 400) from exc

    if pixels.ndim == 3 and pixels.shape[-1] not in (3, 4):
        pixels = pixels[0]  # estudio multi-cuadro: se usa el primer cuadro
    lo, hi = float(pixels.min()), float(pixels.max())
    pixels = (pixels - lo) / (hi - lo or 1.0) * 255.0
    if getattr(ds, "PhotometricInterpretation", "") == "MONOCHROME1":
        pixels = 255.0 - pixels  # en MONOCHROME1 el blanco es el valor mínimo
    return Image.fromarray(pixels.astype(np.uint8)).convert("RGB")


def _png_data_url(image: Image.Image, max_side: int = 1600) -> str:
    preview = image.copy()
    preview.thumbnail((max_side, max_side))
    buffer = io.BytesIO()
    preview.save(buffer, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def decode_upload(data: bytes, filename: str, max_bytes: int) -> DecodedImage:
    if not data:
        raise ImageValidationError("El archivo está vacío.")
    if len(data) > max_bytes:
        raise ImageValidationError(
            f"La imagen supera el tamaño máximo de {max_bytes // (1024 * 1024)} MB.", 413
        )

    suffix = Path(filename or "").suffix.lower()
    if suffix and suffix not in ALLOWED_EXTENSIONS:
        raise ImageValidationError("Formato no permitido. Usa JPG, PNG o DICOM (.dcm).", 415)

    if _is_dicom(data, filename or ""):
        image = _decode_dicom(data)
        return DecodedImage(image, image.width, image.height, True, _png_data_url(image))

    try:
        image = Image.open(io.BytesIO(data))
        if image.format not in {"JPEG", "PNG"}:
            raise ImageValidationError("Formato no permitido. Usa JPG, PNG o DICOM (.dcm).", 415)
        image.load()
    except UnidentifiedImageError as exc:
        raise ImageValidationError("El archivo no es una imagen válida.", 415) from exc
    except OSError as exc:
        raise ImageValidationError("La imagen está dañada o incompleta.", 400) from exc

    image = image.convert("RGB")
    return DecodedImage(image, image.width, image.height, False)
