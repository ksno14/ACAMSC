# ACAMSC — Automated Cobb Angle Measurement for Scoliosis Classification

Aplicación web que mide el ángulo de Cobb en radiografías AP de columna y clasifica la escoliosis.
Proyecto de la Universidad Nacional de Colombia.

- **Backend:** FastAPI. Sirve la API en `/api` y el frontend compilado en `/`.
- **Frontend:** React + Vite. Incluye una explicación de la escoliosis, un rompecabezas de 5×5 y el
  análisis con reporte (imprimible como PDF o descargable como PNG).
- **Modelo:** v1 de `ACAMSC.ipynb`. YOLO26s detecta las vértebras y el ángulo se calcula con la
  inclinación de la columna. En 480 radiografías de AASCE: error medio de 5,8° en la curva principal y
  79,1 % de acierto en la severidad. `ACAMSCv2.ipynb` (YOLO-pose) es experimental y no está conectado.

> Herramienta académica. No reemplaza el diagnóstico de un profesional de la salud.

## Requisitos

- Python 3.11+ (probado con 3.14) y Node.js 20+.
- Pesos del modelo: `ACAMSC/runs/vertebra_s_640/weights/best.pt` (Google Drive), copiados a
  `backend/models/best.pt`. No se suben al repositorio. Sin ellos, la API devuelve resultados
  simulados (`"mock": true`).

## Instalación

```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
npm --prefix frontend install
```

## Uso

Producción (un solo puerto, `http://localhost:8000`):

```powershell
npm --prefix frontend run build
.\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --port 8000
```

Desarrollo (recarga automática): el backend con `uvicorn app.main:app --reload --port 8000` desde
`backend/`, y el frontend con `npm run dev` desde `frontend/` (`http://localhost:5173`, que reenvía
`/api` al backend).

## API

| Método | Ruta                | Descripción                                                  |
| ------ | ------------------- | ------------------------------------------------------------ |
| GET    | `/api/health`       | Estado del servidor y del modelo.                            |
| POST   | `/api/cobb/analyze` | Campo `file`: radiografía JPG, PNG o DICOM (máx. 10 MB).     |

Documentación interactiva en `/api/docs`. La respuesta incluye el ángulo principal, la clasificación
(< 10° normal, 10–25° leve, 25–40° moderada, > 40° severa), las curvas detectadas y las 4 esquinas de
cada vértebra.

## Configuración

| Variable        | Por defecto              | Uso                                                              |
| --------------- | ------------------------ | ---------------------------------------------------------------- |
| `USE_MOCK`      | automático               | Modelo real si existen los pesos; `true` fuerza datos simulados. |
| `MODEL_WEIGHTS` | `backend/models/best.pt` | Ruta de los pesos.                                               |
| `MAX_UPLOAD_MB` | `10`                     | Tamaño máximo de la imagen.                                      |

## Estructura

```
ACAMSC.ipynb, ACAMSCv2.ipynb   entrenamiento y validación de los modelos (Colab)
backend/app/
  main.py                       app FastAPI: /api y el build de React
  routers/cobb.py               POST /api/cobb/analyze
  services/cobb_model.py        modelo v1: detect(), landmarks(), curves()
  services/imaging.py           lectura de JPG, PNG y DICOM
  services/result_builder.py    respuesta común del modelo real y el simulado
frontend/src/
  components/                   Navbar, Hero, Puzzle, CobbAnalyzer, Report, Footer
  assets/                       logos y radiografía de ejemplo
```

## Equipo

Tomás Felipe Garzón Gómez · Juan Sebastián Umaña Camacho · Alejandro Vargas Rojas
