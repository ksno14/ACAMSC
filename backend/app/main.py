"""Aplicación ACAMSC: un solo proceso que expone la API bajo /api y sirve el build de React.

Desarrollo:   uvicorn app.main:app --reload --port 8000   (desde backend/)
Producción:   python -m uvicorn app.main:app --app-dir backend --port 8000   (desde la raíz,
              después de `npm run build` en frontend/)
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.routers import cobb
from app.schemas import HealthResponse
from app.services import cobb_model
from app.services.imaging import DICOM_SUPPORTED

logging.basicConfig(level=logging.INFO, format="%(levelname)s:     %(name)s - %(message)s")
logger = logging.getLogger("acamsc")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.use_mock:
        logger.info("USE_MOCK=true: /api/cobb/analyze devuelve resultados simulados (mock=true).")
    else:
        try:
            cobb_model.load_model()
        except cobb_model.ModelNotConnectedError as exc:
            logger.warning("%s. /api/cobb/analyze responderá 503.", exc)
    yield


app = FastAPI(
    title="ACAMSC API",
    description="Automated Cobb Angle Measurement for Scoliosis Classification",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
)

# CORS solo es necesario si el frontend se abre desde otro origen (p. ej. Vite sin proxy).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api")


@api.get("/health", response_model=HealthResponse, tags=["health"])
def health() -> HealthResponse:
    return HealthResponse(
        mock=settings.use_mock,
        model_loaded=cobb_model.is_model_loaded(),
        max_upload_mb=settings.max_upload_mb,
        dicom_supported=DICOM_SUPPORTED,
    )


api.include_router(cobb.router)
app.include_router(api)

class FrontendFiles(StaticFiles):
    """Archivos del build de React. index.html se revalida siempre (Cache-Control: no-cache) para que
    el navegador tome cada build nuevo; los demás archivos llevan un hash en el nombre y sí se cachean."""

    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if response.media_type == "text/html":
            response.headers["Cache-Control"] = "no-cache"
        return response


# El frontend se monta al final para que /api tenga prioridad.
if (settings.frontend_dist / "index.html").is_file():
    app.mount("/", FrontendFiles(directory=settings.frontend_dist, html=True), name="frontend")
else:
    logger.warning("No se encontró el build del frontend en %s", settings.frontend_dist)

    @app.get("/", include_in_schema=False, response_class=HTMLResponse)
    def frontend_missing() -> str:
        return (
            "<h1>ACAMSC</h1><p>La API está funcionando en <a href='/api/docs'>/api/docs</a>, "
            "pero falta el build del frontend. Ejecuta <code>npm run build</code> en "
            "<code>frontend/</code> y reinicia el servidor.</p>"
        )
