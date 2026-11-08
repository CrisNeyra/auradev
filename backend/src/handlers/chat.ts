import { z } from 'zod'
import { PROMPT_CHAT } from '../ai/contextoEstudio.js'
import { geminiConfigurado, generarTexto } from '../ai/gemini.js'
import { checkRateLimit, clientIp } from '../rateLimit.js'
import type { HttpRequestLike, HttpResponseLike } from '../types/http.js'
import { logError } from '../utils/logger.js'

export const chatSchema = z.object({
  mensajes: z
    .array(
      z.object({
        rol: z.enum(['user', 'asistente']),
        texto: z.string().trim().min(1).max(500),
      })
    )
    .min(1)
    .max(6),
})

export type ChatResponse =
  | { ok: true; respuesta: string }
  | { error: string }

const AVISO =
  'El asistente no está disponible ahora. Escribinos por WhatsApp o el formulario de contacto.'

/**
 * POST /api/chat. Historial corto y respuesta de texto sobre el estudio.
 */
export async function handleChat(
  req: HttpRequestLike,
  res: HttpResponseLike<ChatResponse>
) {
  const ip = clientIp(req)
  const { limited, remaining, resetAt } = await checkRateLimit(`chat:${ip}`)
  res.setHeader('X-RateLimit-Remaining', String(remaining))
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)))

  if (limited) {
    return res.status(429).json({
      error: 'Demasiadas consultas. Intentá nuevamente en unos minutos.',
    })
  }

  const validation = chatSchema.safeParse(req.body)
  if (!validation.success) {
    return res.status(400).json({
      error: validation.error.errors[0]?.message || 'La consulta no es válida.',
    })
  }

  const mensajes = validation.data.mensajes
  if (mensajes[mensajes.length - 1].rol !== 'user') {
    return res.status(400).json({
      error: 'La consulta tiene que terminar con un mensaje tuyo.',
    })
  }

  if (!geminiConfigurado()) {
    return res.status(503).json({ error: AVISO })
  }

  try {
    const respuesta = await generarTexto({
      system: PROMPT_CHAT,
      contents: mensajes.map((m) => ({
        role: m.rol === 'user' ? 'user' : 'model',
        parts: [{ text: m.texto }],
      })),
    })
    return res.status(200).json({ ok: true, respuesta })
  } catch (err) {
    logError('CHAT_GEMINI', err)
    return res.status(502).json({
      error: 'No pudimos responder ahora. Intentá de nuevo o escribinos por contacto.',
    })
  }
}
