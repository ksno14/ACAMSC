import { forwardRef, useMemo, useState } from 'react'
import { CLASSES, SCALE_MAX, classInfo, formatAngle } from '../lib/classification.js'
import { POINT_COLOR, VERTEBRA_COLOR, buildOverlay, exportAnnotatedPng } from '../lib/overlay.js'
import styles from './Report.module.css'

const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short' })

const Report = forwardRef(function Report({ result, imageSrc, fileName }, headingRef) {
  const [showMarks, setShowMarks] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  const overlay = useMemo(() => buildOverlay(result), [result])
  const info = classInfo(result.classification)
  const analyzedAt = new Date(result.analyzed_at ?? Date.now())
  const dateText = dateFormat.format(analyzedAt)
  const markerPos = Math.min(result.cobb_angle, SCALE_MAX) / SCALE_MAX
  const unit = Math.max(overlay.W, overlay.H) / 1000
  const hasMarks = overlay.vertebrae.length > 0 || overlay.loose.length > 0

  const download = async () => {
    setExporting(true)
    setExportError('')
    try {
      await exportAnnotatedPng({ result, imageSrc, dateText })
    } catch (err) {
      setExportError(err.message || 'No se pudo generar la imagen.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <article className={`card print-area ${styles.report}`} aria-labelledby="report-title">
      <header className={styles.header}>
        <div>
          <span className={styles.kicker}>Reporte de análisis</span>
          <h3 id="report-title" ref={headingRef} tabIndex={-1} className={styles.title}>
            Ángulo de Cobb
          </h3>
          <p className={styles.meta}>
            <time dateTime={analyzedAt.toISOString()}>{dateText}</time>
            {fileName ? ` · ${fileName}` : ''}
          </p>
        </div>
        <div className={`${styles.actions} no-print`}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
            Imprimir / guardar PDF
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={download} disabled={exporting || !imageSrc}>
            {exporting ? 'Generando…' : 'Descargar imagen (PNG)'}
          </button>
        </div>
      </header>

      {result.mock && (
        <p className={styles.mock} role="note">
          <strong>Resultado simulado.</strong> El modelo aún no está conectado: estos valores son datos
          de ejemplo generados por el servidor (<code>mock: true</code>) para probar la interfaz.
        </p>
      )}
      {exportError && (
        <p className={styles.errorNote} role="alert">
          {exportError}
        </p>
      )}

      <div className={styles.body}>
        <figure className={styles.figure}>
          <div className={styles.imageBox}>
            {imageSrc ? (
              <img src={imageSrc} alt="Radiografía analizada" className={styles.image} />
            ) : (
              <div
                className={styles.imagePlaceholder}
                style={{ aspectRatio: `${overlay.W} / ${overlay.H}` }}
                aria-hidden="true"
              />
            )}
            {showMarks && hasMarks && (
              <svg
                className={styles.overlay}
                viewBox={`0 0 ${overlay.W} ${overlay.H}`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <g fill="none" stroke={VERTEBRA_COLOR} strokeWidth="1.2" vectorEffect="non-scaling-stroke" opacity="0.85">
                  {overlay.vertebrae.map((v) => (
                    <polygon key={v.index} points={v.points.map((p) => `${p.x},${p.y}`).join(' ')} vectorEffect="non-scaling-stroke" />
                  ))}
                </g>
                {overlay.outlines.map((o, i) => (
                  <polygon
                    key={`o${i}`}
                    points={o.points.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke={o.color}
                    strokeWidth="2.2"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                {overlay.lines.map((l, i) => (
                  <line
                    key={`l${i}`}
                    {...{ x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2 }}
                    stroke={l.color}
                    strokeWidth={l.main ? 3 : 2}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <g fill={POINT_COLOR}>
                  {[...overlay.vertebrae.flatMap((v) => v.points), ...overlay.loose].map((p, i) => (
                    <circle key={i} cx={p.x} cy={p.y} r={2.6 * unit} />
                  ))}
                </g>
                {overlay.labels.map((l, i) => (
                  <text
                    key={`t${i}`}
                    x={l.x}
                    y={l.y}
                    fill={l.color}
                    fontSize={22 * unit}
                    fontWeight="600"
                    textAnchor="end"
                    dominantBaseline="middle"
                    stroke="rgba(0,0,0,0.75)"
                    strokeWidth={5 * unit}
                    paintOrder="stroke"
                  >
                    {l.text}
                  </text>
                ))}
              </svg>
            )}
          </div>
          <figcaption className={`${styles.caption} no-print`}>
            {hasMarks ? (
              <label className={styles.toggle}>
                <input type="checkbox" checked={showMarks} onChange={(e) => setShowMarks(e.target.checked)} />
                Mostrar puntos y líneas detectados
              </label>
            ) : (
              'El modelo no devolvió puntos para dibujar.'
            )}
          </figcaption>
        </figure>

        <div className={styles.data}>
          <div className={styles.angleBlock}>
            <span className={styles.label}>Ángulo de Cobb principal</span>
            <p className={styles.angle} aria-label={`${formatAngle(result.cobb_angle)} grados`}>
              {formatAngle(result.cobb_angle)}
            </p>
            <span className={`${styles.pill} ${styles[info.key]}`}>
              <span className={styles.dot} aria-hidden="true" />
              {result.classification_label || info.label}
            </span>
          </div>

          <div className={styles.scale} aria-hidden="true">
            <div className={styles.scaleBar}>
              {CLASSES.map((c) => (
                <span
                  key={c.key}
                  className={`${styles.segment} ${styles[c.key]} ${c.key === info.key ? styles.segmentActive : ''}`}
                  style={{ flexGrow: c.max - c.min }}
                />
              ))}
              <span className={styles.marker} style={{ left: `${markerPos * 100}%` }} />
            </div>
            <div className={styles.scaleLabels}>
              {CLASSES.map((c) => (
                <span key={c.key} style={{ flexGrow: c.max - c.min }}>
                  {c.short}
                </span>
              ))}
            </div>
          </div>

          <dl className={styles.details}>
            <div>
              <dt>Vértebra límite superior</dt>
              <dd>{result.upper_vertebra ?? '—'}</dd>
            </div>
            <div>
              <dt>Vértebra límite inferior</dt>
              <dd>{result.lower_vertebra ?? '—'}</dd>
            </div>
            {result.vertebrae_detected != null && (
              <div>
                <dt>Vértebras detectadas</dt>
                <dd>{result.vertebrae_detected}</dd>
              </div>
            )}
          </dl>
          {result.upper_vertebra && (
            <p className={styles.footnote}>V1 es la vértebra detectada más alta; la numeración sigue hacia abajo.</p>
          )}

          {result.curves?.length > 1 && (
            <div className={styles.curves}>
              <h4 className={styles.curvesTitle}>Curvas detectadas</h4>
              <ul>
                {result.curves.map((c) => (
                  <li key={`${c.upper_index}-${c.lower_index}`}>
                    <span>
                      {c.upper_vertebra}–{c.lower_vertebra}
                      {c.is_main && <span className={styles.mainTag}>principal</span>}
                    </span>
                    <strong>{formatAngle(c.angle)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.warnings?.length > 0 && (
            <ul className={styles.warnings}>
              {result.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <p className={styles.disclaimer} role="note">
        Herramienta académica. No reemplaza el diagnóstico de un profesional de la salud.
      </p>
    </article>
  )
})

export default Report
