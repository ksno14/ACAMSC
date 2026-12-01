import logoUnal from '../assets/logo_unal.webp'
import styles from './Footer.module.css'

const MEMBERS = [
  { name: 'Tomás Felipe Garzón Gómez', email: 'togarzong@unal.edu.co' },
  { name: 'Juan Sebastián Umaña Camacho', email: 'juumanac@unal.edu.co' },
  { name: 'Alejandro Vargas Rojas', email: 'alevargasro@unal.edu.co' },
]

export default function Footer() {
  return (
    <footer className={`${styles.footer} no-print`}>
      <div className="container">
        <div className={styles.grid}>
          <div>
            <h2 className={styles.heading}>Integrantes</h2>
            <ul className={styles.members}>
              {MEMBERS.map((m) => (
                <li key={m.email}>
                  <span className={styles.name}>{m.name}</span>
                  <a href={`mailto:${m.email}`} className={styles.email}>
                    {m.email}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.institution}>
            <img src={logoUnal} alt="Escudo de la Universidad Nacional de Colombia" className={styles.unalLogo} width="70" height="90" />
            <p className={styles.university}>Universidad Nacional de Colombia</p>
            <p className={styles.date}>Noviembre de 2026</p>
          </div>
        </div>
      </div>
    </footer>
  )
}
