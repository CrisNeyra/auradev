import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import IconBullet from './icons/IconBullet'
import './ServicioModal.css'

interface ServicioOpcion {
  texto: string
  detalle: string
}

interface Servicio {
  titulo: string
  resumen: string
  imagen: string
  opciones: ServicioOpcion[]
}

interface ServicioModalProps {
  servicio: Servicio | null
  isOpen: boolean
  onClose: () => void
}

function prefiereMenosMovimiento() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * Modal de un servicio: focus trap, Escape y `prefers-reduced-motion`.
 *
 * @param servicio - Item del catálogo o `null`
 * @param isOpen - Si el modal está visible
 * @param onClose - Cierra el modal
 */
export default function ServicioModal({ servicio, isOpen, onClose }: ServicioModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  const presenceRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  const isOpenRef = useRef(isOpen)
  const prevOverflowRef = useRef('')
  const scrollLockedRef = useRef(false)
  const reduceMotion = prefiereMenosMovimiento()

  onCloseRef.current = onClose
  isOpenRef.current = isOpen

  const releaseScroll = () => {
    if (!scrollLockedRef.current) return
    document.body.style.overflow = prevOverflowRef.current
    scrollLockedRef.current = false
  }

  useEffect(() => {
    return () => {
      if (!scrollLockedRef.current) return
      document.body.style.overflow = prevOverflowRef.current
      scrollLockedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return

    previousFocusRef.current = document.activeElement as HTMLElement | null
    if (!scrollLockedRef.current) {
      prevOverflowRef.current = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      scrollLockedRef.current = true
    }

    const modal = modalRef.current
    const focusables = modal?.querySelectorAll<HTMLElement>(FOCUSABLE)
    const first = focusables?.[0]
    const last = focusables?.[focusables.length - 1]
    first?.focus({ preventScroll: true })

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current()
        return
      }

      if (e.key === 'Tab' && focusables?.length) {
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      const prev = previousFocusRef.current
      if (prev && typeof prev.focus === 'function') {
        prev.focus({ preventScroll: true })
      }
    }
  }, [isOpen])

  const presencia = reduceMotion
    ? {
        initial: { opacity: 1 },
        animate: { opacity: 1 },
        exit: { opacity: 1 },
        transition: { duration: 0 },
      }
    : {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.2, ease: 'easeOut' as const },
      }

  return (
    <AnimatePresence
      onExitComplete={() => {
        if (!isOpenRef.current) releaseScroll()
      }}
    >
      {isOpen && servicio && (
        <motion.div
          key="servicio-modal"
          ref={presenceRef}
          className="modal-presence"
          {...presencia}
          onUpdate={(latest) => {
            // Al terminar la salida, Framer vuelve a opacidad 1 un frame. Esto lo deja en 0.
            const opacity = latest.opacity
            if (
              !isOpenRef.current &&
              typeof opacity === 'number' &&
              opacity <= 0.01 &&
              presenceRef.current
            ) {
              presenceRef.current.style.setProperty('opacity', '0', 'important')
            }
          }}
        >
          <div className="modal-backdrop" onClick={onClose} />

          <div className="modal-wrapper">
            <div
              ref={modalRef}
              className="modal-content"
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-servicio-titulo"
            >
              <button
                type="button"
                className="modal-close"
                onClick={onClose}
                aria-label="Cerrar modal"
              >
                &times;
              </button>

              <div className="modal-layout">
                <aside
                  className="modal-media"
                  style={{ backgroundImage: `url(${servicio.imagen})` }}
                  aria-hidden="true"
                >
                  <div className="modal-media__overlay" />
                </aside>

                <div className="modal-main">
                  <header className="modal-intro">
                    <h2 id="modal-servicio-titulo" className="modal-titulo">
                      {servicio.titulo}
                    </h2>
                    <p className="modal-resumen">{servicio.resumen}</p>
                  </header>

                  <div className="modal-body">
                    <h3 className="modal-body__titulo">¿Qué incluye este servicio?</h3>
                    <div className="modal-puntos-grid">
                      {servicio.opciones.map((opcion) => (
                        <div key={opcion.texto} className="modal-punto-card">
                          <div className="modal-punto-header">
                            <IconBullet className="modal-punto-icono" />
                            <h4 className="modal-punto-titulo">{opcion.texto}</h4>
                          </div>
                          <p className="modal-punto-detalle">{opcion.detalle}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="modal-footer">
                    <p className="modal-footer-texto">
                      ¿Te interesa este servicio para tu negocio?
                    </p>
                    <a href="#contacto" className="btn btn-rojo" onClick={onClose}>
                      Solicitar presupuesto
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
