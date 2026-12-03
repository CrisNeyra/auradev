import { z } from 'zod'
import {
  geminiConfigurado,
  generarAjuste,
  generarPregunta,
  generarPropuesta,
  propuestaSchema,
  type Propuesta,
} from '../ai/gemini.js'
import { checkRateLimit, clientIp } from '../rateLimit.js'
import type { HttpRequestLike, HttpResponseLike } from '../types/http.js'
import { logError } from '../utils/logger.js'

const idea = z.string().trim().min(1, 'Contanos la idea para armar la propuesta.').max(800)
const tipo = z.enum(['web', 'ecommerce', 'app', 'automatizacion'])
const plazo = z.enum(['urgente', '1-3-meses', 'flexible'])
const aclaracion = z.string().trim().min(1, 'Respondé la pregunta para armar la propuesta.').max(500)

export const laboratorioSchema = z.discriminatedUnion('fase', [
  z.object({ fase: z.literal('pregunta'), idea, tipo, plazo }),
  z.object({ fase: z.literal('propuesta'), idea, tipo, plazo, aclaracion }),
  z.object({
    fase: z.literal('ajuste'),
    idea,
    tipo,
    plazo,
    aclaracion,
    ajuste: z.string().trim().min(1, 'Contanos qué querés cambiar.').max(500),
    propuestaPrevia: propuestaSchema,
  }),
])

export type LaboratorioResponse =
  | { ok: true; fase: 'pregunta'; pregunta: string }
  | { ok: true; fase: 'propuesta' | 'ajuste'; propuesta: Propuesta }
  | { error: string }

const AVISO =
  'El laboratorio no está disponible ahora. Escribinos por WhatsApp o el formulario de contacto.'

const LIMITE_LAB = 12

/**
 * POST /api/laboratorio. Pregunta de ajuste, propuesta o corrección.
 */
export async function handleLaboratorio(
  req: HttpRequestLike,
  res: HttpResponseLike<LaboratorioResponse>
) {
  const ip = clientIp(req)
  const { limited, remaining, resetAt } = await checkRateLimit(`lab:${ip}`, { max: LIMITE_LAB })
  res.setHeader('X-RateLimit-Remaining', String(remaining))
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)))

  if (limited) {
    return res.status(429).json({
      error: 'Demasiadas propuestas. Intentá nuevamente en unos minutos.',
    })
  }

  const validation = laboratorioSchema.safeParse(req.body)
  if (!validation.success) {
    return res.status(400).json({
      error: validation.error.errors[0]?.message || 'La idea no es válida.',
    })
  }

  if (!geminiConfigurado()) {
    return res.status(503).json({ error: AVISO })
  }

  try {
    const data = validation.data
    if (data.fase === 'pregunta') {
      const pregunta = await generarPregunta(data)
      return res.status(200).json({ ok: true, fase: 'pregunta', pregunta })
    }
    if (data.fase === 'propuesta') {
      const propuesta = await generarPropuesta(data)
      return res.status(200).json({ ok: true, fase: 'propuesta', propuesta })
    }
    const propuesta = await generarAjuste(data)
    return res.status(200).json({ ok: true, fase: 'ajuste', propuesta })
  } catch (err) {
    logError('LAB_GEMINI', err)
    return res.status(502).json({
      error: 'No pudimos armar la propuesta. Intentá de nuevo en un momento.',
    })
  }
}
