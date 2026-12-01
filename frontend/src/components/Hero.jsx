import Reveal from './Reveal.jsx'
import SpineIllustration from './SpineIllustration.jsx'
import { CLASSES } from '../lib/classification.js'
import styles from './Hero.module.css'

export default function Hero() {
  return (
    <section id="inicio" className={`section ${styles.hero}`} aria-labelledby="hero-title">
      <div className="container">
        <Reveal className={styles.intro}>
          <span className="eyebrow">Automated Cobb Angle Measurement for Scoliosis Classification</span>
          <h1 id="hero-title" className={styles.title}>
            La curva de la columna,
            <br />
            medida en grados.
          </h1>
          <p className="lead">
            ACAMSC estima el ángulo de Cobb a partir de una radiografía de columna con un modelo de
            visión por computador, y clasifica la escoliosis según su severidad.
          </p>
          <div className={styles.ctas}>
            <a className="btn btn-primary" href="#analisis">
              Analizar una radiografía
            </a>
            <a className="btn btn-secondary" href="#rompecabezas">
              Armar el rompecabezas
            </a>
          </div>
        </Reveal>

        <div className={styles.grid}>
          <Reveal className={`card ${styles.figureCard}`}>
            <SpineIllustration className={styles.figure} />
          </Reveal>

          <div className={styles.explain}>
            <Reveal className={`card ${styles.infoCard}`} delay={80}>
              <h2 className={styles.cardTitle}>¿Qué es la escoliosis?</h2>
              <p className={styles.cardText}>
                Es una curvatura lateral anormal de la columna vertebral. Vista de frente, una columna
                sana es casi recta; con escoliosis forma una curva en «C» o en «S», a menudo con
                rotación de las vértebras.
              </p>
            </Reveal>
            <Reveal className={`card ${styles.infoCard}`} delay={160}>
              <h2 className={styles.cardTitle}>¿Qué es el ángulo de Cobb?</h2>
              <p className={styles.cardText}>
                Es la medida estándar de esa curva: el ángulo entre las vértebras más inclinadas de la
                curva. Se traza una línea por el borde superior de la vértebra límite superior y otra
                por el borde inferior de la vértebra límite inferior; el ángulo que forman es el
                ángulo de Cobb.
              </p>
            </Reveal>
          </div>
        </div>

        <Reveal className={styles.scaleHead}>
          <h2 className={styles.scaleTitle}>Clasificación orientativa</h2>
          <p className={styles.scaleNote}>Según el ángulo de Cobb de la curva principal.</p>
        </Reveal>
        <ol className={styles.scale}>
          {CLASSES.map((c, i) => (
            <Reveal as="li" key={c.key} delay={i * 70} className={`${styles.tile} ${styles[c.key]}`}>
              <span className={styles.tileRange}>{c.range}</span>
              <span className={styles.tileLabel}>{c.key === 'normal' ? 'No se considera escoliosis' : c.short}</span>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
