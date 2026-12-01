import { useMemo } from 'react'

// Ilustración esquemática de una curva escoliótica y su ángulo de Cobb.
// Se calcula con la misma geometría del modelo: cada vértebra se inclina según
// la pendiente de la columna y el ángulo de Cobb es la diferencia de inclinación
// entre las dos vértebras límite.

const N = 12
const W = 64
const H = 24
const AMP = 42
const TOP = 52
const STEP = 38

const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k]

function intersect(p, d, q, e) {
  const det = d[0] * -e[1] - d[1] * -e[0]
  const s = ((q[0] - p[0]) * -e[1] - (q[1] - p[1]) * -e[0]) / det
  return add(p, d, s)
}

export default function SpineIllustration({ className }) {
  const geo = useMemo(() => {
    const span = (N - 1) * STEP
    const verts = Array.from({ length: N }, (_, i) => {
      const y = TOP + i * STEP
      const x = 196 + AMP * Math.sin((Math.PI * i * STEP) / span)
      const a = Math.atan(((AMP * Math.PI) / span) * Math.cos((Math.PI * i * STEP) / span))
      return { x, y, a, n: [Math.cos(a), -Math.sin(a)], t: [Math.sin(a), Math.cos(a)] }
    })
    const top = verts[0]
    const bot = verts[N - 1]
    const mTop = add([top.x, top.y], top.t, -H / 2) // platillo superior de la vértebra límite superior
    const mBot = add([bot.x, bot.y], bot.t, H / 2) // platillo inferior de la vértebra límite inferior
    const pTop = add(mTop, top.n, -150)
    const pBot = add(mBot, bot.n, -150)
    const cross = intersect(pTop, top.t, pBot, bot.t)
    const angle = ((top.a - bot.a) * 180) / Math.PI
    // Arco entre las dos perpendiculares, centrado en su intersección.
    const r = 30
    const a1 = add(cross, top.t, -r)
    const a2 = add(cross, bot.t, r)
    return { verts, mTop, mBot, pTop, pBot, cross, angle, a1, a2, r, top, bot }
  }, [])

  const { verts, mTop, mBot, pTop, pBot, cross, angle, a1, a2, r, top, bot } = geo
  const line = (p, q) => ({ x1: p[0], y1: p[1], x2: q[0], y2: q[1] })

  return (
    <svg
      className={className}
      viewBox="0 0 340 540"
      role="img"
      aria-labelledby="spine-title spine-desc"
    >
      <title id="spine-title">Esquema del ángulo de Cobb</title>
      <desc id="spine-desc">
        Columna con una curva lateral. Se trazan líneas por el borde superior de la vértebra más
        inclinada arriba y por el borde inferior de la más inclinada abajo; el ángulo entre ellas es
        el ángulo de Cobb, de unos {Math.round(angle)} grados.
      </desc>

      <path
        d={`M ${verts.map((v) => `${v.x.toFixed(1)} ${v.y.toFixed(1)}`).join(' L ')}`}
        fill="none"
        stroke="#d2d2d7"
        strokeWidth="2"
        strokeDasharray="2 5"
        strokeLinecap="round"
      />

      {verts.map((v, i) => {
        const end = i === 0 || i === N - 1
        return (
          <rect
            key={i}
            x={-W / 2}
            y={-H / 2}
            width={W}
            height={H}
            rx="7"
            transform={`translate(${v.x.toFixed(2)} ${v.y.toFixed(2)}) rotate(${((-v.a * 180) / Math.PI).toFixed(2)})`}
            fill={end ? '#0071e3' : '#e8e8ed'}
            stroke={end ? '#0060c0' : '#c7c7cc'}
            strokeWidth="1"
          />
        )
      })}

      <g stroke="#0071e3" strokeWidth="2" strokeLinecap="round">
        <line {...line(add(mTop, top.n, 52), pTop)} />
        <line {...line(add(mBot, bot.n, 52), pBot)} />
      </g>
      <g stroke="#6e6e73" strokeWidth="1.5" strokeDasharray="4 4" fill="none">
        <line {...line(pTop, cross)} />
        <line {...line(pBot, cross)} />
      </g>
      <path
        d={`M ${a1[0]} ${a1[1]} A ${r} ${r} 0 0 1 ${a2[0]} ${a2[1]}`}
        fill="none"
        stroke="#1d1d1f"
        strokeWidth="2"
      />
      <text x={cross[0] - r - 10} y={cross[1] + 6} textAnchor="end" fontSize="20" fontWeight="600" fill="#1d1d1f">
        {Math.round(angle)}°
      </text>
    </svg>
  )
}
