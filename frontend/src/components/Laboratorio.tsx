import { useState } from 'react'
import { API_URL, leerError } from '../config/api'
import { useRevelado } from '../hooks/useRevelado'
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

const VACIO = 'Tu propuesta va a aparecer acá, armándose en vivo.'

/** Sección para esbozar un proyecto y ver plazo, etapas y mejoras con IA. */
export default function Laboratorio() {
  const [idea, setIdea] = useState('')
  const [tipo, setTipo] = useState<Tipo>('web')
  const [plazo, setPlazo] = useState<Plazo>('1-3-meses')
  const [estado, setEstado] = useState<'idle' | 'enviando' | 'ok' | 'error'>('idle')
  const [error, setError] = useState('')
  const [propuesta, setPropuesta] = useState<Propuesta | null>(null)
  const resumen = useRevelado(propuesta?.resumen || '', estado === 'ok' && Boolean(propuesta))
  const listaLista = !propuesta || resumen.length >= propuesta.resumen.length

  const generar = async (e: React.FormEvent) => {
    e.preventDefault()
    const texto = idea.trim()
    if (!texto) {
      setEstado('error')
      setError('Contanos la idea para armar la propuesta.')
      return
    }

    setEstado('enviando')
    setError('')
    setPropuesta(null)

    try {
      const res = await fetch(`${API_URL}/api/laboratorio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea: texto, tipo, plazo }),
      })
      if (!res.ok) {
        throw new Error(await leerError(res, 'No pudimos armar la propuesta.'))
      }
      const data = await res.json()
      if (!data.propuesta?.resumen) throw new Error('No pudimos armar la propuesta.')
      setPropuesta(data.propuesta)
      setEstado('ok')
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
            Describí el proyecto y en segundos tenés un plan inicial: plazo
            orientativo, etapas y mejoras que se pueden sumar con IA. Después lo
            afinamos juntos.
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
              {estado === 'enviando' ? 'Generando…' : 'Generar propuesta'}
            </button>
          </form>

          <div className="laboratorio__resultado" aria-live="polite">
            {estado === 'enviando' && <p className="laboratorio__vacio">Armando la propuesta…</p>}
            {estado === 'error' && <p className="laboratorio__error">{error}</p>}
            {estado !== 'enviando' && !propuesta && estado !== 'error' && (
              <p className="laboratorio__vacio">{VACIO}</p>
            )}
            {propuesta && (
              <article>
                <h3>Propuesta inicial</h3>
                <p>{resumen}</p>
                {listaLista && (
                  <>
                    <h4>Plazo orientativo</h4>
                    <p>{propuesta.plazo}</p>
                    <h4>Etapas</h4>
                    <ol>
                      {propuesta.etapas.map((etapa) => (
                        <li key={etapa.nombre}>
                          <strong>{etapa.nombre}.</strong> {etapa.detalle}
                        </li>
                      ))}
                    </ol>
                    <h4>Stack sugerido</h4>
                    <ul className="laboratorio__stack">
                      {propuesta.stack.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <h4>Mejoras con IA</h4>
                    <ul>
                      {propuesta.mejorasIa.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <p>{propuesta.siguientePaso}</p>
                    <a className="btn btn-borde" href="#contacto">
                      Seguir esta idea con el equipo
                    </a>
                  </>
                )}
              </article>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
