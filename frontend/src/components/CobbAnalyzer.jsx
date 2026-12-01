import { useEffect, useRef, useState } from 'react'
import sampleXray from '../assets/ejemplo_alejandro.png'
import { analyzeImage, getHealth } from '../lib/api.js'
import Reveal from './Reveal.jsx'
import Report from './Report.jsx'
import styles from './CobbAnalyzer.module.css'

const MAX_MB = 10
const ACCEPT = '.jpg,.jpeg,.png,.dcm,image/jpeg,image/png,application/dicom'
const IMAGE_TYPES = ['image/jpeg', 'image/png']

const extOf = (name) => name.slice(name.lastIndexOf('.')).toLowerCase()
const isDicom = (file) => ['.dcm', '.dicom'].includes(extOf(file.name)) || file.type === 'application/dicom'

function validate(file) {
  const okType = IMAGE_TYPES.includes(file.type) || ['.jpg', '.jpeg', '.png'].includes(extOf(file.name)) || isDicom(file)
  if (!okType) return 'Formato no permitido. Usa una imagen JPG, PNG o DICOM (.dcm).'
  if (file.size > MAX_MB * 1024 * 1024) return `La imagen pesa ${(file.size / 1048576).toFixed(1)} MB. El máximo es ${MAX_MB} MB.`
  if (file.size === 0) return 'El archivo está vacío.'
  return ''
}

const formatSize = (bytes) =>
  bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`

export default function CobbAnalyzer() {
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [status, setStatus] = useState('idle') // idle | loading | done | error
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [health, setHealth] = useState(null)
  const [healthError, setHealthError] = useState(false)

  const inputRef = useRef(null)
  const reportHeadingRef = useRef(null)
  const abortRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    getHealth(controller.signal)
      .then(setHealth)
      .catch((err) => err.name !== 'AbortError' && setHealthError(true))
    return () => controller.abort()
  }, [])

  // Libera la URL temporal de la vista previa al cambiar de archivo o salir.
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl])

  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => {
    if (status === 'done' && result) {
      reportHeadingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      reportHeadingRef.current?.focus({ preventScroll: true })
    }
  }, [status, result])

  const pickFile = (candidate) => {
    if (!candidate) return
    const problem = validate(candidate)
    if (problem) {
      setError(problem)
      setStatus('error')
      return
    }
    abortRef.current?.abort()
    setFile(candidate)
    setPreviewUrl(isDicom(candidate) ? '' : URL.createObjectURL(candidate))
    setResult(null)
    setError('')
    setStatus('idle')
  }

  const loadSample = async () => {
    try {
      const blob = await (await fetch(sampleXray)).blob()
      pickFile(new File([blob], 'radiografia-ejemplo.png', { type: 'image/png' }))
    } catch {
      setError('No se pudo cargar la imagen de ejemplo.')
      setStatus('error')
    }
  }

  const clear = () => {
    abortRef.current?.abort()
    setFile(null)
    setPreviewUrl('')
    setResult(null)
    setError('')
    setStatus('idle')
    if (inputRef.current) inputRef.current.value = ''
  }

  const analyze = async () => {
    if (!file) return
    const controller = new AbortController()
    abortRef.current = controller
    setStatus('loading')
    setError('')
    setResult(null)
    try {
      const data = await analyzeImage(file, controller.signal)
      setResult(data)
      setStatus('done')
    } catch (err) {
      if (err.name === 'AbortError') return
      setError(err.message || 'Ocurrió un error inesperado.')
      setStatus('error')
    }
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    pickFile(e.dataTransfer.files?.[0])
  }

  const dragProps = {
    onDragEnter: (e) => {
      e.preventDefault()
      setDragOver(true)
    },
    onDragOver: (e) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false)
    },
    onDrop,
  }

  const loading = status === 'loading'

  return (
    <section id="analisis" className="section" aria-labelledby="analysis-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">Análisis</span>
          <h2 id="analysis-title" className="headline">
            Mide el ángulo de Cobb.
          </h2>
          <p className="lead">
            Sube una radiografía frontal (AP) de columna completa. El modelo detecta las vértebras,
            calcula su inclinación y entrega el ángulo de la curva principal.
          </p>
        </Reveal>

        <Reveal className={`card ${styles.panel}`}>
          <input
            ref={inputRef}
            id="xray-input"
            type="file"
            accept={ACCEPT}
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />

          {!file ? (
            <div
              className={`${styles.dropzone} ${dragOver ? styles.dragOver : ''}`}
              onClick={() => inputRef.current?.click()}
              {...dragProps}
            >
              <svg className={styles.uploadIcon} viewBox="0 0 48 48" aria-hidden="true">
                <path d="M24 31V9m0 0-8 8m8-8 8 8" />
                <path d="M9 29v6a4 4 0 0 0 4 4h22a4 4 0 0 0 4-4v-6" />
              </svg>
              <p className={styles.dropTitle}>Arrastra aquí tu radiografía</p>
              <p id="upload-hint" className={styles.dropHint}>
                JPG, PNG o DICOM (.dcm) · máximo {MAX_MB} MB
              </p>
              <div className={styles.dropActions}>
                <button
                  type="button"
                  className="btn btn-primary"
                  aria-describedby="upload-hint"
                  onClick={(e) => {
                    e.stopPropagation()
                    inputRef.current?.click()
                  }}
                >
                  Seleccionar archivo
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={(e) => {
                    e.stopPropagation()
                    loadSample()
                  }}
                >
                  Usar imagen de ejemplo
                </button>
              </div>
            </div>
          ) : (
            <div className={`${styles.selected} ${dragOver ? styles.dragOver : ''}`} {...dragProps}>
              <div className={styles.thumb}>
                {previewUrl ? (
                  <img src={previewUrl} alt={`Vista previa de ${file.name}`} />
                ) : (
                  <div className={styles.dicomThumb}>
                    <span>DICOM</span>
                    <small>La vista previa se genera al analizar</small>
                  </div>
                )}
                {loading && (
                  <div className={styles.scanning} aria-hidden="true">
                    <span />
                  </div>
                )}
              </div>

              <div className={styles.fileInfo}>
                <p className={styles.fileName}>{file.name}</p>
                <p className={styles.fileMeta}>
                  {isDicom(file) ? 'DICOM' : file.type.replace('image/', '').toUpperCase()} · {formatSize(file.size)}
                </p>

                <div className={styles.fileActions}>
                  <button type="button" className="btn btn-primary" onClick={analyze} disabled={loading} aria-busy={loading}>
                    {loading ? (
                      <>
                        <span className={styles.spinner} aria-hidden="true" /> Analizando…
                      </>
                    ) : status === 'done' ? (
                      'Analizar de nuevo'
                    ) : (
                      'Analizar'
                    )}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => inputRef.current?.click()} disabled={loading}>
                    Cambiar imagen
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={clear}>
                    {loading ? 'Cancelar' : 'Quitar'}
                  </button>
                </div>
                <p className={styles.statusLine} aria-live="polite">
                  {loading && 'Analizando la radiografía. Esto puede tardar unos segundos…'}
                  {status === 'done' && 'Análisis completado. El reporte está abajo.'}
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className={styles.error} role="alert">
              <strong>No se pudo completar.</strong> {error}
            </div>
          )}

          <p className={styles.server}>
            <span className={`${styles.serverDot} ${healthError ? styles.off : health ? styles.on : ''}`} aria-hidden="true" />
            {healthError
              ? 'No hay conexión con el servidor.'
              : !health
                ? 'Comprobando el servidor…'
                : health.mock
                  ? 'Servidor en modo demostración: los resultados son simulados.'
                  : health.model_loaded
                    ? 'Modelo conectado.'
                    : 'El modelo aún no está conectado.'}
          </p>
        </Reveal>

        {result && status === 'done' && (
          <Report
            ref={reportHeadingRef}
            result={result}
            imageSrc={result.preview_image || previewUrl}
            fileName={file?.name}
          />
        )}
      </div>
    </section>
  )
}
