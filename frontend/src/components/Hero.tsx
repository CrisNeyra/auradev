import { useRef, useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import heroMp4 from '../img/hero0.mp4'
import heroPoster from '../img/hero0.jpg'
import './Hero.css'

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
 * Hero de inicio: un video en loop. En móvil o con reduced-motion muestra el poster.
 */
export default function Hero() {
  const [permitirVideo, setPermitirVideo] = useState(false)
  const seccionRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const visibleRef = useRef(true)

  useEffect(() => {
    setPermitirVideo(!prefiereMenosMovimiento() && !esViewportMovil())
  }, [])

  useEffect(() => {
    if (!permitirVideo) return
    const v = videoRef.current
    if (v && visibleRef.current) {
      const p = v.play()
      if (p && typeof p.catch === 'function') p.catch(() => {})
    }
  }, [permitirVideo])

  useEffect(() => {
    if (!permitirVideo) return
    const seccion = seccionRef.current
    if (!seccion || typeof IntersectionObserver === 'undefined') return

    const obs = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting
        const v = videoRef.current
        if (!v) return
        if (entry.isIntersecting) {
          const p = v.play()
          if (p && typeof p.catch === 'function') p.catch(() => {})
        } else {
          v.pause()
        }
      },
      { threshold: 0.15 }
    )

    obs.observe(seccion)
    return () => obs.disconnect()
  }, [permitirVideo])

  return (
    <section id="inicio" className="hero" ref={seccionRef}>
      <div className="hero__video-layer" aria-hidden="true">
        {permitirVideo ? (
          <video
            ref={videoRef}
            className="hero__video"
            poster={heroPoster}
            muted
            loop
            playsInline
            autoPlay={false}
            preload="metadata"
          >
            <source src={heroMp4} type="video/mp4" />
          </video>
        ) : (
          <img
            className="hero__video hero__poster"
            src={heroPoster}
            alt=""
            fetchPriority="high"
          />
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
