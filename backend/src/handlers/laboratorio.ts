import { z } from 'zod'
import { geminiConfigurado, generarPropuesta, type Propuesta } from '../ai/gemini.js'
import { checkRateLimit, clientIp } from '../rateLimit.js'
import type { HttpRequestLike, HttpResponseLike } from '../types/http.js'
import { logError } from '../utils/logger.js'

export const laboratorioSchema = z.object({
  idea: z.string().trim().min(1, 'Contanos la idea para armar la propuesta.').max(800),
  tipo: z.enum(['web', 'ecommerce', 'app', 'automatizacion']),
  plazo: z.enum(['urgente', '1-3-meses', 'flexible']),
})

export type LaboratorioResponse =
  | { ok: true; propuesta: Propuesta }
  | { error: string }

const AVISO =
  'El laboratorio no está disponible ahora. Escribinos por WhatsApp o el formulario de contacto.'

/**
 * POST /api/laboratorio. Idea, tipo y plazo → propuesta validada.
 */
export async function handleLaboratorio(
  req: HttpRequestLike,
  res: HttpResponseLike<LaboratorioResponse>
) {
  const ip = clientIp(req)
  const { limited, remaining, resetAt } = await checkRateLimit(`lab:${ip}`)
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
    const propuesta = await generarPropuesta(validation.data)
    return res.status(200).json({ ok: true, propuesta })
  } catch (err) {
    logError('LAB_GEMINI', err)
    return res.status(502).json({
      error: 'No pudimos armar la propuesta. Intentá de nuevo en un momento.',
    })
  }
}
