import { useEffect, useState } from 'react'
import { API_URL, leerError } from '../config/api'
import Reveal from './Reveal'
import './Laboratorio.css'

const TIPOS = [
  { id: 'web', label: 'Sitio web' },
  { id: 'ecommerce', label: 'E-commerce' },
  { id: 'app', label: 'App / Sistema' },
  { id: 'automatizacion', label: 'Automatización / IA' },
] as const

const PLAZOS = [
  { id: 'urgente', label: 'Lo antes posible' },
  { id: '1-3-meses', label: '1 a 3 meses' },
  { id: 'flexible', label: 'Flexible' },
] as const

const BLOQUES = 6

type Tipo = (typeof TIPOS)[number]['id']
type Plazo = (typeof PLAZOS)[number]['id']

type Propuesta = {
  resumen: string
  plazo: string
  etapas: { nombre: string; detalle: string }[]
  stack: string[]
  mejorasIa: string[]
  siguientePaso: string
}

const VACIO = 'Contanos la idea. Primero te hago una pregunta y después armo la propuesta.'

function menosMovimiento() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

/** Sección para esbozar un proyecto: pregunta, propuesta y un ajuste. */
export default function Laboratorio() {
  const [idea, setIdea] = useState('')
  const [tipo, setTipo] = useState<Tipo>('web')
  const [plazo, setPlazo] = useState<Plazo>('1-3-meses')
  const [estado, setEstado] = useState<'idle' | 'enviando' | 'error'>('idle')
  const [error, setError] = useState('')
  const [pregunta, setPregunta] = useState('')
  const [aclaracion, setAclaracion] = useState('')
  const [propuesta, setPropuesta] = useState<Propuesta | null>(null)
  const [version, setVersion] = useState(0)
  const [ajuste, setAjuste] = useState('')
  const [visibles, setVisibles] = useState(0)

  useEffect(() => {
    if (!propuesta) {
      setVisibles(0)
      return
    }
    if (menosMovimiento()) {
      setVisibles(BLOQUES)
      return
    }
    setVisibles(1)
    const id = window.setInterval(() => {
      setVisibles((n) => {
        if (n >= BLOQUES) {
          window.clearInterval(id)
          return n
        }
        return n + 1
      })
    }, 140)
    return () => window.clearInterval(id)
  }, [propuesta, version])

  const base = { idea: idea.trim(), tipo, plazo }

  const pedir = async (body: Record<string, unknown>) => {
    setEstado('enviando')
    setError('')
    const res = await fetch(`${API_URL}/api/laboratorio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      throw new Error(await leerError(res, 'No pudimos armar la propuesta.'))
    }
    return res.json()
  }

  const generar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!base.idea) {
      setEstado('error')
      setError('Contanos la idea para armar la propuesta.')
      return
    }
    setPregunta('')
    setAclaracion('')
    setPropuesta(null)
    setAjuste('')
    try {
      const data = await pedir({ fase: 'pregunta', ...base })
      if (typeof data.pregunta !== 'string' || !data.pregunta) {
        throw new Error('No pudimos armar la pregunta.')
      }
      setPregunta(data.pregunta)
      setEstado('idle')
    } catch (err) {
      setEstado('error')
      setError(err instanceof Error ? err.message : 'No pudimos armar la propuesta.')
    }
  }

  const armar = async (e: React.FormEvent) => {
    e.preventDefault()
    const texto = aclaracion.trim()
    if (!texto) {
      setEstado('error')
      setError('Respondé la pregunta para armar la propuesta.')
      return
    }
    try {
      const data = await pedir({ fase: 'propuesta', ...base, aclaracion: texto })
      if (!data.propuesta?.resumen) throw new Error('No pudimos armar la propuesta.')
      setPropuesta(data.propuesta)
      setVersion((n) => n + 1)
      setAjuste('')
      setEstado('idle')
    } catch (err) {
      setEstado('error')
      setError(err instanceof Error ? err.message : 'No pudimos armar la propuesta.')
    }
  }

  const corregir = async (e: React.FormEvent) => {
    e.preventDefault()
    const nota = ajuste.trim()
    if (!nota || !propuesta) {
      setEstado('error')
      setError('Contanos qué querés cambiar.')
      return
    }
    try {
      const data = await pedir({
        fase: 'ajuste',
        ...base,
        aclaracion: aclaracion.trim(),
        ajuste: nota,
        propuestaPrevia: propuesta,
      })
      if (!data.propuesta?.resumen) throw new Error('No pudimos armar la propuesta.')
      setPropuesta(data.propuesta)
      setVersion((n) => n + 1)
      setAjuste('')
      setEstado('idle')
    } catch (err) {
      setEstado('error')
      setError(err instanceof Error ? err.message : 'No pudimos armar la propuesta.')
    }
  }

  return (
    <section id="laboratorio" className="seccion laboratorio">
      <div className="contenedor">
        <Reveal className="seccion-head laboratorio__head">
          <span className="seccion-eyebrow">Laboratorio IA</span>
          <h2 className="seccion-titulo">Contame tu idea y la IA arma una propuesta</h2>
          <p className="seccion-sub">
            Describí el proyecto. La IA te hace una pregunta para afinarlo y después
            arma plazo, etapas y mejoras. Si algo no cierra, se puede corregir.
          </p>
        </Reveal>

        <div className="laboratorio__grid">
          <form className="laboratorio__form" onSubmit={generar}>
            <label htmlFor="lab-idea">Tu idea</label>
            <textarea
              id="lab-idea"
              value={idea}
              maxLength={800}
              rows={6}
              placeholder="Por ejemplo: una app para un consultorio que ordene turnos y recordatorios"
              onChange={(e) => setIdea(e.target.value)}
            />

            <fieldset>
              <legend>Tipo de proyecto</legend>
              <div className="laboratorio__chips">
                {TIPOS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={tipo === item.id ? 'is-activo' : ''}
                    aria-pressed={tipo === item.id}
                    onClick={() => setTipo(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend>Plazo deseado</legend>
              <div className="laboratorio__chips">
                {PLAZOS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={plazo === item.id ? 'is-activo' : ''}
                    aria-pressed={plazo === item.id}
                    onClick={() => setPlazo(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <button type="submit" className="btn btn-rojo" disabled={estado === 'enviando'}>
              {estado === 'enviando' && !pregunta ? 'Pensando…' : 'Generar propuesta'}
            </button>
          </form>

          <div className="laboratorio__resultado" aria-live="polite">
            {estado === 'enviando' && (
              <p className="laboratorio__vacio">
                {pregunta && !propuesta ? 'Armando la propuesta…' : pregunta ? 'Corrigiendo…' : 'Pensando una pregunta…'}
              </p>
            )}
            {estado === 'error' && <p className="laboratorio__error">{error}</p>}
            {estado !== 'enviando' && !pregunta && estado !== 'error' && (
              <p className="laboratorio__vacio">{VACIO}</p>
            )}

            {pregunta && estado !== 'enviando' && (
              <div className="laboratorio__hilo">
                <p className="laboratorio__pregunta">{pregunta}</p>
                {propuesta ? (
                  <p className="laboratorio__aclaracion">{aclaracion}</p>
                ) : (
                  <form className="laboratorio__ajuste" onSubmit={armar}>
                    <label htmlFor="lab-aclaracion">Tu respuesta</label>
                    <textarea
                      id="lab-aclaracion"
                      value={aclaracion}
                      maxLength={500}
                      rows={3}
                      onChange={(e) => setAclaracion(e.target.value)}
                    />
                    <button type="submit" className="btn btn-rojo">
                      Armar propuesta
                    </button>
                  </form>
                )}
              </div>
            )}

            {propuesta && estado !== 'enviando' && (
              <article key={version}>
                {visibles > 0 && (
                  <div className="laboratorio__bloque">
                    <h3>Propuesta inicial</h3>
                    <p>{propuesta.resumen}</p>
                  </div>
                )}
                {visibles > 1 && (
                  <div className="laboratorio__bloque">
                    <h4>Plazo orientativo</h4>
                    <p>{propuesta.plazo}</p>
                  </div>
                )}
                {visibles > 2 && (
                  <div className="laboratorio__bloque">
                    <h4>Etapas</h4>
                    <ol>
                      {propuesta.etapas.map((etapa) => (
                        <li key={etapa.nombre}>
                          <strong>{etapa.nombre}.</strong> {etapa.detalle}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                {visibles > 3 && (
                  <div className="laboratorio__bloque">
                    <h4>Stack sugerido</h4>
                    <ul className="laboratorio__stack">
                      {propuesta.stack.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {visibles > 4 && (
                  <div className="laboratorio__bloque">
                    <h4>Mejoras con IA</h4>
                    <ul>
                      {propuesta.mejorasIa.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {visibles > 5 && (
                  <div className="laboratorio__bloque">
                    <p>{propuesta.siguientePaso}</p>
                    <a className="btn btn-borde" href="#contacto">
                      Seguir esta idea con el equipo
                    </a>
                    <form className="laboratorio__ajuste" onSubmit={corregir}>
                      <label htmlFor="lab-ajuste">Ajustar esta propuesta</label>
                      <textarea
                        id="lab-ajuste"
                        value={ajuste}
                        maxLength={500}
                        rows={3}
                        placeholder="Por ejemplo: sacá el e-commerce y dejá solo los turnos"
                        onChange={(e) => setAjuste(e.target.value)}
                      />
                      <button type="submit" className="btn btn-borde" disabled={!ajuste.trim()}>
                        Corregir propuesta
                      </button>
                    </form>
                  </div>
                )}
              </article>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
