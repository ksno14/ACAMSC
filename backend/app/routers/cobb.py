"""Endpoint de análisis: POST /api/cobb/analyze (multipart/form-data, campo "file")."""

from __future__ import annotations

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.config import settings
from app.schemas import CobbResult
from app.services import cobb_model
from app.services.imaging import ImageValidationError, decode_upload
from app.services.mock_model import mock_predict

router = APIRouter(prefix="/cobb", tags=["cobb"])


@router.post(
    "/analyze",
    response_model=CobbResult,
    summary="Analiza una radiografía y calcula el ángulo de Cobb",
    responses={
        400: {"description": "Archivo inválido"},
        413: {"description": "Archivo demasiado grande"},
        415: {"description": "Formato no permitido"},
        503: {"description": "Modelo aún no conectado"},
    },
)
async def analyze(file: UploadFile = File(..., description="Radiografía JPG, PNG o DICOM")) -> CobbResult:
    # Se lee un byte más del máximo para detectar archivos demasiado grandes sin cargarlos enteros.
    data = await file.read(settings.max_upload_bytes + 1)
    try:
        decoded = await run_in_threadpool(
            decode_upload, data, file.filename or "", settings.max_upload_bytes
        )
    except ImageValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    if settings.use_mock:
        result = mock_predict(data, decoded.width, decoded.height)
    else:
        try:
            result = await run_in_threadpool(cobb_model.predict, decoded.image)
        except cobb_model.ModelNotConnectedError as exc:
            raise HTTPException(status_code=503, detail="Modelo aún no conectado") from exc

    if decoded.is_dicom:
        result.preview_image = decoded.preview_data_url
    return result
