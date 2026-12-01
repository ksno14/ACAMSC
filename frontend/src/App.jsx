import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import Puzzle from './components/Puzzle.jsx'
import CobbAnalyzer from './components/CobbAnalyzer.jsx'
import Footer from './components/Footer.jsx'

export default function App() {
  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <Navbar />
      <main id="contenido">
        <Hero />
        <Puzzle />
        <CobbAnalyzer />
      </main>
      <Footer />
    </>
  )
}
