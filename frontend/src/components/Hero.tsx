import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import heroMp4 from '../img/hero0.mp4'
import heroPoster from '../img/hero0-poster.jpg'
import './Hero.css'

const CRUCE_S = 0.6
const FUNDIDO_CRUCE_MS = 520

function prefiereMenosMovimiento() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

function esViewportMovil() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(max-width: 768px)').matches
  )
}

/**
 * Hero de inicio: el primer fotograma del video actual está desde el arranque.
 * En escritorio el mp4 lo cubre en cuanto reproduce. El segundo clip entra
 * solo para el fundido del loop. En móvil o reduced-motion queda el fotograma.
 */
export default function Hero() {
  const [permitirVideo, setPermitirVideo] = useState(
    () => !prefiereMenosMovimiento() && !esViewportMovil()
  )
  const [enMarcha, setEnMarcha] = useState(false)
  const [enLoop, setEnLoop] = useState(false)
  const [capa, setCapa] = useState(0)
  const seccionRef = useRef<HTMLElement>(null)
  const videos = useRef<(HTMLVideoElement | null)[]>([null, null])
  const capaRef = useRef(0)
  const cruzandoRef = useRef(false)
  const visibleRef = useRef(true)

  useEffect(() => {
    setPermitirVideo(!prefiereMenosMovimiento() && !esViewportMovil())
  }, [])

  useEffect(() => {
    if (!permitirVideo) return
    const primero = videos.current[0]
    const alReproducir = () => {
      setEnMarcha(true)
      requestAnimationFrame(() => setEnLoop(true))
    }
    primero?.addEventListener('playing', alReproducir)
    if (primero && !primero.paused && primero.currentTime > 0) {
      alReproducir()
    } else if (primero && visibleRef.current) {
      primero.play()?.catch(() => {})
    }

    const onTime = (index: number) => () => {
      if (cruzandoRef.current || capaRef.current !== index) return
      const actual = videos.current[index]
      if (!actual || !Number.isFinite(actual.duration) || actual.duration < 1.5) return
      if (actual.duration - actual.currentTime > CRUCE_S) return
      const otro = index === 0 ? 1 : 0
      const siguiente = videos.current[otro]
      if (!siguiente) return

      cruzandoRef.current = true
      capaRef.current = otro
      const play = () => {
        siguiente.play()?.catch(() => {})
      }
      if (siguiente.currentTime > 0.05) {
        siguiente.addEventListener('seeked', play, { once: true })
        siguiente.currentTime = 0
      } else {
        play()
      }
      setCapa(otro)
      window.setTimeout(() => {
        actual.pause()
        try {
          actual.currentTime = 0
        } catch {
          /* el elemento puede haberse desmontado */
        }
        cruzandoRef.current = false
      }, FUNDIDO_CRUCE_MS)
    }

    const offs = [0, 1].map((i) => {
      const v = videos.current[i]
      if (!v) return () => {}
      const fn = onTime(i)
      v.addEventListener('timeupdate', fn)
      return () => v.removeEventListener('timeupdate', fn)
    })

    return () => {
      primero?.removeEventListener('playing', alReproducir)
      offs.forEach((off) => off())
    }
  }, [permitirVideo, enMarcha])

  useEffect(() => {
    if (!permitirVideo) return
    const seccion = seccionRef.current
    if (!seccion || typeof IntersectionObserver === 'undefined') return

    const obs = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting
        const lista = videos.current
        if (!entry.isIntersecting) {
          lista.forEach((v) => v?.pause())
          return
        }
        const activo = lista[capaRef.current]
        activo?.play()?.catch(() => {})
      },
      { threshold: 0.15 }
    )

    obs.observe(seccion)
    return () => obs.disconnect()
  }, [permitirVideo])

  return (
    <section id="inicio" className="hero" ref={seccionRef}>
      <div className={`hero__video-layer${enLoop ? ' is-loop' : ''}`} aria-hidden="true">
        <img
          className={`hero__video hero__poster${enMarcha ? ' is-oculto' : ''}`}
          src={heroPoster}
          alt=""
          fetchPriority="high"
        />
        {permitirVideo && (
          <video
            ref={(nodo) => {
              videos.current[0] = nodo
            }}
            className={`hero__video${capa === 0 && enMarcha ? ' is-visible' : ''}`}
            muted
            playsInline
            autoPlay
            preload="auto"
          >
            <source src={heroMp4} type="video/mp4" />
          </video>
        )}
        {permitirVideo && enMarcha && (
          <video
            ref={(nodo) => {
              videos.current[1] = nodo
            }}
            className={`hero__video${capa === 1 ? ' is-visible' : ''}`}
            muted
            playsInline
            preload="auto"
          >
            <source src={heroMp4} type="video/mp4" />
          </video>
        )}
      </div>

      <div className="hero__scrim" aria-hidden="true" />

      <div className="contenedor hero__inner">
        <div className="hero__content">
          <span className="hero__badge">Estudio de Desarrollo Digital</span>
          <h1 className="hero__title">
            Construimos el <span className="acento-amarillo">software</span> que
            tu negocio <span className="acento-rojo">necesita.</span>
          </h1>
          <p className="hero__text">
            En AuraDev diseñamos y desarrollamos soluciones digitales a medida:
            aplicaciones, automatizaciones, sistemas CRM e integraciones que
            hacen crecer tu empresa.
          </p>
          <div className="hero__actions">
            <motion.a
              href="#contacto"
              className="btn btn-rojo"
              whileHover={permitirVideo ? { scale: 1.05 } : undefined}
              whileTap={permitirVideo ? { scale: 0.95 } : undefined}
            >
              Contáctanos
            </motion.a>
            <motion.a
              href="#portafolio"
              className="btn btn-borde"
              whileHover={permitirVideo ? { scale: 1.05 } : undefined}
              whileTap={permitirVideo ? { scale: 0.95 } : undefined}
            >
              Ver proyectos
            </motion.a>
          </div>

          <div className="hero__stats">
            {[
              { n: '8', t: 'Proyectos entregados con éxito' },
              { n: 'Fullstack', t: 'React, API y base de datos' },
              { n: 'Multi-canal', t: 'Alertas al equipo' },
            ].map((s, i) => (
              <motion.div
                key={i}
                className="hero__stat"
                initial={permitirVideo ? { opacity: 0, y: 20 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  permitirVideo ? { delay: 0.6 + i * 0.15 } : { duration: 0 }
                }
              >
                <strong>{s.n}</strong>
                <span>{s.t}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
