import { useEffect, useRef, useState } from 'react'
import { API_URL, leerError } from '../config/api'
import './ChatAsistente.css'

const SALUDO =
  'Hola, soy el asistente de AuraDev. Puedo orientarte sobre servicios, plazos y cómo trabajar con el estudio.'

const PRESENTACION =
  'Hola, soy el asistente de AuraDev. Te oriento sobre servicios, plazos y cómo trabajar con el estudio.'

type Rol = 'user' | 'asistente'

type Mensaje = {
  id: number
  rol: Rol
  texto: string
  entra?: boolean
}

function textoPlano(texto: string) {
  return texto.replace(/\*\*/g, '').replace(/`/g, '')
}

function Robot() {
  return (
    <svg className="chat-asistente__robot" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <line x1="32" y1="8" x2="32" y2="14" stroke="#FFD400" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="5" r="3.5" fill="#FFD400" />
      <rect x="4" y="24" width="8" height="12" rx="2" fill="#FFD400" />
      <rect x="52" y="24" width="8" height="12" rx="2" fill="#FFD400" />
      <rect x="14" y="14" width="36" height="32" rx="8" fill="#FFD400" />
      <rect className="robot__ojo" x="20" y="22" width="8" height="8" rx="1.5" fill="#0A0A0A" />
      <rect className="robot__ojo robot__ojo--der" x="36" y="22" width="8" height="8" rx="1.5" fill="#0A0A0A" />
      <rect x="24" y="34" width="16" height="3" rx="1.5" fill="#0A0A0A" />
      <rect x="22" y="46" width="20" height="10" rx="3" fill="#FFD400" />
      <rect x="28" y="49" width="8" height="4" rx="1" fill="#0A0A0A" />
    </svg>
  )
}

function Burbuja({ mensaje }: { mensaje: Mensaje }) {
  return (
    <p
      className={`chat-asistente__burbuja chat-asistente__burbuja--${mensaje.rol}${
        mensaje.entra ? ' chat-asistente__burbuja--entra' : ''
      }`}
    >
      {mensaje.texto}
    </p>
  )
}

/** Panel flotante a la izquierda del botón de WhatsApp. */
export default function ChatAsistente() {
  const [abierto, setAbierto] = useState(false)
  const [saludoVisible, setSaludoVisible] = useState(false)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [mensajes, setMensajes] = useState<Mensaje[]>([
    { id: 1, rol: 'asistente', texto: SALUDO },
  ])
  const listaRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const botonRef = useRef<HTMLButtonElement>(null)
  const abiertoRef = useRef(false)
  const idRef = useRef(2)

  abiertoRef.current = abierto

  useEffect(() => {
    const mostrar = window.setTimeout(() => {
      if (!abiertoRef.current) setSaludoVisible(true)
    }, 1600)
    return () => window.clearTimeout(mostrar)
  }, [])

  useEffect(() => {
    if (!saludoVisible) return
    const ocultar = window.setTimeout(() => setSaludoVisible(false), 5600)
    return () => window.clearTimeout(ocultar)
  }, [saludoVisible])

  useEffect(() => {
    if (!abierto) return
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false)
        botonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [abierto])

  useEffect(() => {
    const el = listaRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [mensajes, abierto, enviando])

  const cerrar = () => {
    setAbierto(false)
    botonRef.current?.focus()
  }

  const abrir = () => {
    setSaludoVisible(false)
    setAbierto(true)
  }

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    const consulta = texto.trim()
    if (!consulta || enviando) return

    const propio: Mensaje = { id: idRef.current++, rol: 'user', texto: consulta }
    const historial = [...mensajes, propio].slice(-6)
    setMensajes((prev) => [...prev, propio])
    setTexto('')
    setEnviando(true)

    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensajes: historial.map(({ rol, texto: t }) => ({ rol, texto: t })),
        }),
      })
      if (!res.ok) {
        throw new Error(await leerError(res, 'No pudimos responder ahora.'))
      }
      const data = await res.json()
      const respuesta = typeof data.respuesta === 'string' ? data.respuesta : ''
      if (!respuesta) throw new Error('No pudimos responder ahora.')
      setMensajes((prev) => [
        ...prev,
        { id: idRef.current++, rol: 'asistente', texto: textoPlano(respuesta), entra: true },
      ])
    } catch (err) {
      const aviso = err instanceof Error ? err.message : 'No pudimos responder ahora.'
      setMensajes((prev) => [
        ...prev,
        { id: idRef.current++, rol: 'asistente', texto: aviso },
      ])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="chat-asistente">
      {saludoVisible && !abierto && (
        <button
          type="button"
          className="chat-asistente__saludo"
          aria-label={`Cerrar presentación. ${PRESENTACION}`}
          onClick={() => setSaludoVisible(false)}
        >
          <span aria-hidden="true">{PRESENTACION}</span>
        </button>
      )}
      {abierto && (
        <div
          className="chat-asistente__panel"
          role="dialog"
          aria-labelledby="chat-asistente-titulo"
        >
          <header className="chat-asistente__head">
            <h2 id="chat-asistente-titulo">Asistente AuraDev</h2>
            <button type="button" className="chat-asistente__cerrar" onClick={cerrar}>
              Cerrar
            </button>
          </header>
          <div className="chat-asistente__mensajes" ref={listaRef} aria-live="polite">
            {mensajes.map((m) => (
              <Burbuja key={m.id} mensaje={m} />
            ))}
            {enviando && (
              <p
                className="chat-asistente__burbuja chat-asistente__burbuja--asistente chat-asistente__espera"
                aria-label="Escribiendo"
              >
                <span />
                <span />
                <span />
              </p>
            )}
          </div>
          <form className="chat-asistente__form" onSubmit={enviar}>
            <label className="chat-asistente__label" htmlFor="chat-asistente-input">
              Tu consulta
            </label>
            <textarea
              id="chat-asistente-input"
              ref={inputRef}
              rows={2}
              maxLength={500}
              value={texto}
              placeholder="Preguntá por servicios o plazos"
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  e.currentTarget.form?.requestSubmit()
                }
              }}
            />
            <button type="submit" className="btn btn-rojo" disabled={enviando || !texto.trim()}>
              Enviar
            </button>
          </form>
        </div>
      )}
      <button
        ref={botonRef}
        type="button"
        className="chat-asistente__btn"
        aria-label={abierto ? 'Cerrar asistente de AuraDev' : 'Abrir asistente de AuraDev'}
        aria-expanded={abierto}
        onClick={() => (abierto ? cerrar() : abrir())}
      >
        <Robot />
      </button>
    </div>
  )
}
