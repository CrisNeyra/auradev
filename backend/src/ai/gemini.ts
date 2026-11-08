import { z } from 'zod'
import { PROMPT_LABORATORIO } from './contextoEstudio.js'

const MODELO_DEFAULT = 'gemini-2.5-flash'
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

export const propuestaSchema = z.object({
  resumen: z.string().min(1).max(700),
  plazo: z.string().min(1).max(240),
  etapas: z
    .array(
      z.object({
        nombre: z.string().min(1).max(80),
        detalle: z.string().min(1).max(400),
      })
    )
    .min(2)
    .max(5),
  stack: z.array(z.string().min(1).max(60)).min(1).max(8),
  mejorasIa: z.array(z.string().min(1).max(280)).min(2).max(6),
  siguientePaso: z.string().min(1).max(400),
})

export type Propuesta = z.infer<typeof propuestaSchema>

type Turno = { role: 'user' | 'model'; parts: { text: string }[] }

export function geminiConfigurado(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim())
}

export function modeloGemini(): string {
  return process.env.GEMINI_MODEL?.trim() || MODELO_DEFAULT
}

/** Saca el primer objeto JSON, aunque venga envuelto en un bloque markdown. */
export function extraerJson(texto: string): unknown {
  const limpio = texto.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const inicio = limpio.indexOf('{')
  const fin = limpio.lastIndexOf('}')
  if (inicio === -1 || fin <= inicio) {
    throw new Error('La respuesta no incluye JSON')
  }
  return JSON.parse(limpio.slice(inicio, fin + 1))
}

/**
 * Llama a generateContent. La clave no sale del servidor.
 */
export async function generarTexto(opts: {
  system: string
  contents: Turno[]
  json?: boolean
}): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key) throw new Error('GEMINI_API_KEY ausente')

  const url = `${ENDPOINT}/${encodeURIComponent(modeloGemini())}:generateContent?key=${encodeURIComponent(key)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: opts.contents,
      generationConfig: {
        temperature: opts.json ? 0.3 : 0.5,
        maxOutputTokens: opts.json ? 1400 : 700,
        ...(opts.json ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  })

  if (!res.ok) {
    const detalle = await res.text().catch(() => '')
    throw new Error(`Gemini respondió ${res.status}: ${detalle.slice(0, 180)}`)
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const texto =
    data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || ''
  if (!texto.trim()) throw new Error('Gemini devolvió una respuesta vacía')
  return texto.trim()
}

const TIPOS: Record<string, string> = {
  web: 'Sitio web',
  ecommerce: 'E-commerce',
  app: 'App / Sistema',
  automatizacion: 'Automatización / IA',
}

const PLAZOS: Record<string, string> = {
  urgente: 'Lo antes posible',
  '1-3-meses': '1 a 3 meses',
  flexible: 'Flexible',
}

/**
 * Pide una propuesta y la valida. Si el JSON no cierra, reintenta una vez.
 */
export async function generarPropuesta(input: {
  idea: string
  tipo: string
  plazo: string
}): Promise<Propuesta> {
  const pedido = `Idea: ${input.idea}\nTipo de proyecto: ${TIPOS[input.tipo] || input.tipo}\nPlazo deseado: ${PLAZOS[input.plazo] || input.plazo}`
  let anterior = ''

  for (let intento = 0; intento < 2; intento++) {
    const system =
      intento === 0
        ? PROMPT_LABORATORIO
        : `${PROMPT_LABORATORIO}\n\nEl intento anterior no era JSON válido. Respondé únicamente el objeto JSON.\n${anterior.slice(0, 500)}`
    const texto = await generarTexto({
      system,
      contents: [{ role: 'user', parts: [{ text: pedido }] }],
      json: true,
    })
    try {
      return propuestaSchema.parse(extraerJson(texto))
    } catch {
      anterior = texto
    }
  }

  throw new Error('La propuesta no llegó en un formato válido')
}
