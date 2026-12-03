import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import heroMp4 from '../img/hero0.mp4'
import './Hero.css'

const CRUCE_S = 0.6
const FUNDIDO_ENTRADA_MS = 700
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

function capturarFrame(video: HTMLVideoElement): string | null {
  if (!video.videoWidth || !video.videoHeight) return null
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(video, 0, 0)
  try {
    return canvas.toDataURL('image/jpeg', 0.82)
  } catch {
    return null
  }
}

/**
 * Hero de inicio: un video en loop con fundido al empalme.
 * En móvil o con reduced-motion muestra un fotograma del mismo video.
 */
export default function Hero() {
  const [permitirVideo, setPermitirVideo] = useState(
    () => !prefiereMenosMovimiento() && !esViewportMovil()
  )
  const [revelado, setRevelado] = useState(false)
  const [enLoop, setEnLoop] = useState(false)
  const [capa, setCapa] = useState(0)
  const [posterVivo, setPosterVivo] = useState<string | null>(null)
  const [posterListo, setPosterListo] = useState(false)
  const seccionRef = useRef<HTMLElement>(null)
  const muestraRef = useRef<HTMLVideoElement>(null)
  const videos = useRef<(HTMLVideoElement | null)[]>([null, null])
  const capaRef = useRef(0)
  const cruzandoRef = useRef(false)
  const visibleRef = useRef(true)

  useEffect(() => {
    setPermitirVideo(!prefiereMenosMovimiento() && !esViewportMovil())
  }, [])

  useEffect(() => {
    if (!posterVivo) return
    const id = requestAnimationFrame(() => setPosterListo(true))
    return () => cancelAnimationFrame(id)
  }, [posterVivo])

  useEffect(() => {
    if (permitirVideo) return
    const video = muestraRef.current
    if (!video) return

    let cancelado = false
    const capturar = () => {
      if (cancelado) return
      const url = capturarFrame(video)
      if (url) setPosterVivo(url)
      video.pause()
    }
    const preparar = () => {
      if (cancelado) return
      video.addEventListener('seeked', capturar, { once: true })
      try {
        video.currentTime = 0.05
      } catch {
        video.removeEventListener('seeked', capturar)
      }
    }

    if (video.readyState >= 2) preparar()
    else video.addEventListener('loadeddata', preparar, { once: true })

    return () => {
      cancelado = true
      video.pause()
    }
  }, [permitirVideo])

  useEffect(() => {
    if (!permitirVideo) return
    const primero = videos.current[0]
    let esperaLoop = 0
    const alReproducir = () => {
      setRevelado(true)
      esperaLoop = window.setTimeout(() => setEnLoop(true), FUNDIDO_ENTRADA_MS)
    }
    primero?.addEventListener('playing', alReproducir, { once: true })
    if (primero && !primero.paused && primero.currentTime > 0) {
      primero.removeEventListener('playing', alReproducir)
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
      window.clearTimeout(esperaLoop)
      primero?.removeEventListener('playing', alReproducir)
      offs.forEach((off) => off())
    }
  }, [permitirVideo])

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
        {permitirVideo ? (
          [0, 1].map((i) => (
            <video
              key={i}
              ref={(nodo) => {
                videos.current[i] = nodo
              }}
              className={`hero__video${capa === i && revelado ? ' is-visible' : ''}`}
              muted
              playsInline
              autoPlay={false}
              preload="auto"
            >
              <source src={heroMp4} type="video/mp4" />
            </video>
          ))
        ) : (
          <>
            <video
              ref={muestraRef}
              className="hero__video hero__video--muestra"
              muted
              playsInline
              preload="auto"
            >
              <source src={heroMp4} type="video/mp4" />
            </video>
            {posterVivo && (
              <img
                className={`hero__video hero__poster-vivo${posterListo ? ' is-visible' : ''}`}
                src={posterVivo}
                alt=""
              />
            )}
          </>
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
