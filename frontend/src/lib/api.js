// Cliente de la API. Las rutas son relativas (/api/...): en desarrollo las reenvía
// el proxy de Vite y en producción las atiende el mismo servidor FastAPI.

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function errorFrom(response) {
  let detail = ''
  try {
    const body = await response.json()
    detail = typeof body.detail === 'string' ? body.detail : ''
  } catch {
    /* respuesta sin JSON */
  }
  const fallback = {
    413: 'La imagen es demasiado grande.',
    415: 'Formato de archivo no permitido.',
    503: 'Modelo aún no conectado.',
  }
  return new ApiError(detail || fallback[response.status] || `Error del servidor (${response.status}).`, response.status)
}

export async function getHealth(signal) {
  const response = await fetch('/api/health', { signal })
  if (!response.ok) throw await errorFrom(response)
  return response.json()
}

export async function analyzeImage(file, signal) {
  const form = new FormData()
  form.append('file', file, file.name)
  let response
  try {
    response = await fetch('/api/cobb/analyze', { method: 'POST', body: form, signal })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError('No se pudo conectar con el servidor. ¿Está corriendo el backend?', 0)
  }
  if (!response.ok) throw await errorFrom(response)
  return response.json()
}
