import { useCallback, useEffect, useRef, useState } from 'react'
// Radiografía del rompecabezas. Para cambiarla, reemplacen este archivo o el import.
import xray from '../assets/ejemplo_alejandro.png'
import Reveal from './Reveal.jsx'
import styles from './Puzzle.module.css'

const SIZE = 5
const TOTAL = SIZE * SIZE
const DRAG_THRESHOLD = 6 // px que hay que mover para que cuente como arrastre y no como clic

const solved = () => Array.from({ length: TOTAL }, (_, i) => i)
const isSolved = (order) => order.every((piece, pos) => piece === pos)

function shuffled() {
  const a = solved()
  do {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
  } while (isSolved(a))
  return a
}

const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

function pieceStyle(piece) {
  const row = Math.floor(piece / SIZE)
  const col = piece % SIZE
  return {
    backgroundImage: `url(${xray})`,
    backgroundSize: `${SIZE * 100}% ${SIZE * 100}%`,
    backgroundPosition: `${(col * 100) / (SIZE - 1)}% ${(row * 100) / (SIZE - 1)}%`,
  }
}

export default function Puzzle() {
  const [order, setOrder] = useState(shuffled)
  const [moves, setMoves] = useState(0)
  const [selected, setSelected] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [done, setDone] = useState(false)
  const [showRef, setShowRef] = useState(false)
  const [focusIndex, setFocusIndex] = useState(0)
  const [drag, setDrag] = useState(null) // { index, dx, dy }
  const [dropTarget, setDropTarget] = useState(null)
  const [ratio, setRatio] = useState(3 / 4)
  const [announce, setAnnounce] = useState('')

  const boardRef = useRef(null)
  const pieceRefs = useRef([])
  const pointer = useRef(null)
  const suppressClickUntil = useRef(0)

  // La proporción del tablero sigue a la imagen, así sirve cualquier radiografía.
  useEffect(() => {
    const img = new Image()
    img.onload = () => img.naturalWidth && setRatio(img.naturalWidth / img.naturalHeight)
    img.src = xray
  }, [])

  // Cronómetro: empieza con el primer movimiento y se detiene al completar.
  useEffect(() => {
    if (!startedAt || done) return undefined
    const tick = () => setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [startedAt, done])

  useEffect(() => {
    if (moves > 0 && isSolved(order)) {
      setDone(true)
      setSelected(null)
      setShowRef(false)
      if (startedAt) setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }
  }, [order, moves, startedAt])

  const swap = useCallback(
    (a, b) => {
      if (a === b || done) return
      setOrder((prev) => {
        const next = [...prev]
        ;[next[a], next[b]] = [next[b], next[a]]
        return next
      })
      setMoves((m) => m + 1)
      setStartedAt((t) => t ?? Date.now())
    },
    [done],
  )

  const restart = () => {
    setOrder(shuffled())
    setMoves(0)
    setSelected(null)
    setStartedAt(null)
    setElapsed(0)
    setDone(false)
    setShowRef(false)
    setAnnounce('Piezas mezcladas. Nuevo juego.')
  }

  const select = (index) => {
    if (done) return
    if (selected === null) {
      setSelected(index)
      setAnnounce(`Pieza seleccionada en fila ${Math.floor(index / SIZE) + 1}, columna ${(index % SIZE) + 1}. Elige otra para intercambiarlas.`)
    } else if (selected === index) {
      setSelected(null)
      setAnnounce('Selección cancelada.')
    } else {
      swap(selected, index)
      setSelected(null)
      setAnnounce('Piezas intercambiadas.')
    }
  }

  // ---------- Arrastrar y soltar (Pointer Events: mouse, lápiz y táctil) ----------

  const cellAt = (x, y) => {
    const rect = boardRef.current?.getBoundingClientRect()
    if (!rect || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return null
    const col = Math.min(SIZE - 1, Math.floor(((x - rect.left) / rect.width) * SIZE))
    const row = Math.min(SIZE - 1, Math.floor(((y - rect.top) / rect.height) * SIZE))
    return row * SIZE + col
  }

  const onPointerDown = (e, index) => {
    if (done || (e.pointerType === 'mouse' && e.button !== 0)) return
    pointer.current = { index, x: e.clientX, y: e.clientY, active: false }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e) => {
    const p = pointer.current
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!p.active && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    p.active = true
    setDrag({ index: p.index, dx, dy })
    setDropTarget(cellAt(e.clientX, e.clientY))
  }

  const onPointerUp = (e) => {
    const p = pointer.current
    pointer.current = null
    if (!p?.active) return
    suppressClickUntil.current = performance.now() + 400
    const target = cellAt(e.clientX, e.clientY)
    setDrag(null)
    setDropTarget(null)
    if (target !== null && target !== p.index) {
      swap(p.index, target)
      setSelected(null)
      setFocusIndex(target)
    }
  }

  const onPointerCancel = () => {
    pointer.current = null
    setDrag(null)
    setDropTarget(null)
  }

  const onClick = (index) => {
    if (performance.now() < suppressClickUntil.current) return
    setFocusIndex(index)
    select(index)
  }

  // ---------- Teclado: flechas para moverse, Enter/Espacio para seleccionar ----------

  const onKeyDown = (e, index) => {
    const row = Math.floor(index / SIZE)
    const col = index % SIZE
    const targets = {
      ArrowUp: row > 0 ? index - SIZE : index,
      ArrowDown: row < SIZE - 1 ? index + SIZE : index,
      ArrowLeft: col > 0 ? index - 1 : index,
      ArrowRight: col < SIZE - 1 ? index + 1 : index,
      Home: row * SIZE,
      End: row * SIZE + SIZE - 1,
    }
    if (e.key in targets) {
      e.preventDefault()
      const next = targets[e.key]
      setFocusIndex(next)
      pieceRefs.current[next]?.focus()
    } else if (e.key === 'Escape' && selected !== null) {
      setSelected(null)
      setAnnounce('Selección cancelada.')
    }
  }

  const placed = order.filter((piece, pos) => piece === pos).length

  return (
    <section id="rompecabezas" className="section section--alt" aria-labelledby="puzzle-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">Rompecabezas</span>
          <h2 id="puzzle-title" className="headline">
            Arma la columna.
          </h2>
          <p className="lead">
            Una radiografía de columna dividida en {TOTAL} piezas. Intercambia las piezas arrastrándolas o
            tocando dos de ellas hasta reconstruir la imagen.
          </p>
        </Reveal>

        <div className={styles.layout}>
          <Reveal className={styles.boardWrap} style={{ '--ratio': ratio }}>
            <div className={styles.frame}>
            <div
              ref={boardRef}
              className={`${styles.board} ${done ? styles.boardDone : ''}`}
              role="grid"
              aria-label={`Tablero del rompecabezas, ${SIZE} por ${SIZE}`}
              style={{ '--size': SIZE }}
              aria-describedby="puzzle-help"
            >
              {Array.from({ length: SIZE }, (_, r) => (
                <div role="row" key={r} className={styles.row}>
                  {Array.from({ length: SIZE }, (_, c) => {
                    const index = r * SIZE + c
                    const piece = order[index]
                    const isDragging = drag?.index === index
                    const classes = [
                      styles.piece,
                      selected === index && styles.selected,
                      isDragging && styles.dragging,
                      dropTarget === index && drag && !isDragging && styles.target,
                    ]
                      .filter(Boolean)
                      .join(' ')
                    return (
                      <div role="gridcell" key={c} className={styles.cell}>
                        <button
                          type="button"
                          ref={(el) => (pieceRefs.current[index] = el)}
                          className={classes}
                          style={{
                            ...pieceStyle(piece),
                            ...(isDragging ? { transform: `translate(${drag.dx}px, ${drag.dy}px) scale(1.08)` } : null),
                          }}
                          tabIndex={index === focusIndex ? 0 : -1}
                          aria-pressed={selected === index}
                          aria-label={`Pieza ${piece + 1}, en fila ${r + 1}, columna ${c + 1}${piece === index ? ', en su lugar' : ''}`}
                          disabled={done}
                          onPointerDown={(e) => onPointerDown(e, index)}
                          onPointerMove={onPointerMove}
                          onPointerUp={onPointerUp}
                          onPointerCancel={onPointerCancel}
                          onClick={() => onClick(index)}
                          onKeyDown={(e) => onKeyDown(e, index)}
                          onFocus={() => setFocusIndex(index)}
                        />
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
            <img
              src={xray}
              alt="Imagen de referencia: radiografía completa de la columna"
              className={`${styles.reference} ${showRef ? styles.referenceVisible : ''}`}
              aria-hidden={!showRef}
            />
            </div>

            {done && (
              <div className={styles.congrats} role="status">
                <svg className={styles.check} viewBox="0 0 52 52" aria-hidden="true">
                  <circle cx="26" cy="26" r="24" />
                  <path d="M15 27 l7 7 l15 -16" />
                </svg>
                <h3 className={styles.congratsTitle}>¡Felicitaciones!</h3>
                <p className={styles.congratsText}>
                  Armaste la radiografía en <strong>{formatTime(elapsed)}</strong> con{' '}
                  <strong>{moves}</strong> {moves === 1 ? 'movimiento' : 'movimientos'}.
                </p>
                <button type="button" className="btn btn-primary btn-sm" onClick={restart}>
                  Jugar de nuevo
                </button>
              </div>
            )}
          </Reveal>

          <Reveal className={styles.panel} delay={120}>
            <dl className={styles.stats}>
              <div className={`card ${styles.stat}`}>
                <dt>Movimientos</dt>
                <dd>{moves}</dd>
              </div>
              <div className={`card ${styles.stat}`}>
                <dt>Tiempo</dt>
                <dd>
                  <time dateTime={`PT${elapsed}S`}>{formatTime(elapsed)}</time>
                </dd>
              </div>
              <div className={`card ${styles.stat}`}>
                <dt>En su lugar</dt>
                <dd>
                  {placed}
                  <span className={styles.statOf}>/{TOTAL}</span>
                </dd>
              </div>
            </dl>

            <div className={styles.actions}>
              <button type="button" className="btn btn-primary" onClick={restart}>
                Reiniciar y mezclar
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                aria-pressed={showRef}
                onClick={() => setShowRef((v) => !v)}
                disabled={done}
              >
                {showRef ? 'Ocultar referencia' : 'Ver imagen de referencia'}
              </button>
            </div>

            <p id="puzzle-help" className={styles.help}>
              Arrastra una pieza sobre otra para intercambiarlas, o toca dos piezas seguidas. Con el
              teclado: usa las flechas para moverte, Enter o Espacio para seleccionar y Escape para
              cancelar.
            </p>
          </Reveal>
        </div>

        <p className="visually-hidden" aria-live="polite">
          {done ? `Rompecabezas completado en ${formatTime(elapsed)} con ${moves} movimientos.` : announce}
        </p>
      </div>
    </section>
  )
}
