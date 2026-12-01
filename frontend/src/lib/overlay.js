// Geometría de las marcas que se dibujan sobre la radiografía a partir de la
// respuesta del backend. La usa Report.jsx (SVG en pantalla) y exportAnnotatedPng
// (canvas para descargar), así ambos dibujos son idénticos.

import { classInfo, formatAngle } from './classification.js'

export const CURVE_COLORS = ['#ffd60a', '#30d158', '#ff375f', '#ff9f0a']
export const VERTEBRA_COLOR = '#64d2ff'
export const POINT_COLOR = '#ff453a'

const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })

export function buildOverlay(result) {
  const { landmarks = [], curves = [], image_width: W, image_height: H } = result

  // Agrupa los puntos por vértebra (TL, TR, BR, BL).
  const byVertebra = new Map()
  const loose = []
  for (const p of landmarks) {
    if (p.vertebra == null || !p.corner) {
      loose.push(p)
      continue
    }
    if (!byVertebra.has(p.vertebra)) byVertebra.set(p.vertebra, {})
    byVertebra.get(p.vertebra)[p.corner] = p
  }

  const vertebrae = [...byVertebra.entries()]
    .filter(([, q]) => q.TL && q.TR && q.BR && q.BL)
    .map(([index, q]) => ({ index, quad: q, points: [q.TL, q.TR, q.BR, q.BL] }))
  const quadOf = new Map(vertebrae.map((v) => [v.index, v.quad]))

  const sorted = [...curves].sort((a, b) => a.upper_index - b.upper_index)
  const lines = []
  const outlines = []
  const labels = []

  sorted.forEach((curve, k) => {
    const color = CURVE_COLORS[k % CURVE_COLORS.length]
    const upper = quadOf.get(curve.upper_index)
    const lower = quadOf.get(curve.lower_index)
    if (!upper || !lower) return

    // Platillo superior de la vértebra límite superior y platillo inferior de la inferior,
    // prolongados 1,5 veces su ancho a cada lado (como plot_cobb del notebook).
    for (const [a, b] of [
      [upper.TL, upper.TR],
      [lower.BL, lower.BR],
    ]) {
      const m = mid(a, b)
      const dx = b.x - a.x
      const dy = b.y - a.y
      lines.push({ x1: m.x - 1.5 * dx, y1: m.y - 1.5 * dy, x2: m.x + 1.5 * dx, y2: m.y + 1.5 * dy, color, main: curve.is_main })
    }
    outlines.push({ points: [upper.TL, upper.TR, upper.BR, upper.BL], color })
    outlines.push({ points: [lower.TL, lower.TR, lower.BR, lower.BL], color })

    const yTop = mid(upper.TL, upper.BR).y
    const yBot = mid(lower.TL, lower.BR).y
    labels.push({
      x: W * 0.97,
      y: (yTop + yBot) / 2,
      text: `${formatAngle(curve.angle)} (${curve.upper_vertebra}–${curve.lower_vertebra})`,
      color,
      main: curve.is_main,
    })
  })

  return { W, H, vertebrae, loose, lines, outlines, labels }
}

/** Dibuja la radiografía con las marcas y un pie con el resultado, y la descarga como PNG. */
export async function exportAnnotatedPng({ result, imageSrc, dateText }) {
  const img = await new Promise((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('No se pudo cargar la imagen.'))
    el.src = imageSrc
  })

  const o = buildOverlay(result)
  const k = img.naturalWidth / o.W // por si la vista previa está reducida
  const w = img.naturalWidth
  const h = img.naturalHeight
  const band = Math.round(Math.max(110, h * 0.1))
  const unit = Math.max(w, h) / 1000

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h + band
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, w, h)

  const poly = (points, color, width) => {
    ctx.beginPath()
    points.forEach((p, i) => (i ? ctx.lineTo(p.x * k, p.y * k) : ctx.moveTo(p.x * k, p.y * k)))
    ctx.closePath()
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }

  o.vertebrae.forEach((v) => poly(v.points, VERTEBRA_COLOR, 1.2 * unit))
  o.outlines.forEach((v) => poly(v.points, v.color, 2.2 * unit))
  ctx.lineCap = 'round'
  o.lines.forEach((l) => {
    ctx.beginPath()
    ctx.moveTo(l.x1 * k, l.y1 * k)
    ctx.lineTo(l.x2 * k, l.y2 * k)
    ctx.strokeStyle = l.color
    ctx.lineWidth = (l.main ? 3 : 2) * unit
    ctx.stroke()
  })
  ctx.fillStyle = POINT_COLOR
  ;[...o.vertebrae.flatMap((v) => v.points), ...o.loose].forEach((p) => {
    ctx.beginPath()
    ctx.arc(p.x * k, p.y * k, 2.4 * unit, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.font = `600 ${Math.round(22 * unit)}px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  o.labels.forEach((l) => {
    ctx.lineWidth = 5 * unit
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'
    ctx.strokeText(l.text, l.x * k, l.y * k)
    ctx.fillStyle = l.color
    ctx.fillText(l.text, l.x * k, l.y * k)
  })

  // Pie con el resultado
  const info = classInfo(result.classification)
  const pad = band * 0.16
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#1d1d1f'
  ctx.font = `700 ${Math.round(band * 0.24)}px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`
  ctx.fillText(
    `Ángulo de Cobb: ${formatAngle(result.cobb_angle)} · ${info.label}${result.mock ? ' (SIMULADO)' : ''}`,
    pad,
    h + pad,
  )
  ctx.fillStyle = '#6e6e73'
  ctx.font = `400 ${Math.round(band * 0.15)}px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`
  ctx.fillText(`ACAMSC · ${dateText}`, pad, h + pad + band * 0.32)
  ctx.fillText('Herramienta académica. No reemplaza el diagnóstico de un profesional de la salud.', pad, h + pad + band * 0.52)

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
  a.href = url
  a.download = `acamsc-reporte-${stamp}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
