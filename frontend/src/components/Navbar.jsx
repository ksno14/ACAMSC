import { useEffect, useState } from 'react'
import logo from '../assets/logo.png'
import styles from './Navbar.module.css'

const LINKS = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'rompecabezas', label: 'Rompecabezas' },
  { id: 'analisis', label: 'Análisis' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('inicio')
  const [scrolled, setScrolled] = useState(false)

  // Resalta el enlace de la sección visible.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    LINKS.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const close = () => setOpen(false)

  return (
    <header className={`${styles.header} ${scrolled || open ? styles.scrolled : ''} no-print`}>
      <nav className={styles.nav} aria-label="Navegación principal">
        <a href="#inicio" className={styles.brand} onClick={close} aria-label="ACAMSC, ir al inicio">
          <img src={logo} alt="" className={styles.logo} width="51" height="32" />
          <span className={styles.brandText}>ACAMSC</span>
        </a>

        <button
          type="button"
          className={`${styles.toggle} ${open ? styles.toggleOpen : ''}`}
          aria-expanded={open}
          aria-controls="nav-links"
          aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
        </button>

        <ul id="nav-links" className={`${styles.links} ${open ? styles.linksOpen : ''}`}>
          {LINKS.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={close}
                className={`${styles.link} ${active === id ? styles.active : ''}`}
                aria-current={active === id ? 'location' : undefined}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
