import { z } from 'zod'
import { PROMPT_AJUSTE, PROMPT_LABORATORIO, PROMPT_PREGUNTA } from './contextoEstudio.js'

const MODELO_DEFAULT = 'gemini-3.5-flash'
const RESPALDOS = ['gemini-flash-latest', 'gemini-3.1-flash-lite']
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

function modelosAProbar(): string[] {
  const lista = [modeloGemini(), ...RESPALDOS]
  return lista.filter((modelo, i) => modelo && lista.indexOf(modelo) === i)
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

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: opts.contents,
    generationConfig: {
      temperature: opts.json ? 0.3 : 0.5,
      maxOutputTokens: opts.json ? 1400 : 700,
      ...(opts.json ? { responseMimeType: 'application/json' } : {}),
    },
  })

  let ultimoError = 'Gemini no respondió'
  for (const modelo of modelosAProbar()) {
    const url = `${ENDPOINT}/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(key)}`
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(12000),
      })
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[]
        }
        const texto =
          data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || ''
        if (texto.trim()) return texto.trim()
        ultimoError = 'Gemini devolvió una respuesta vacía'
        continue
      }
      const detalle = await res.text().catch(() => '')
      ultimoError = `Gemini respondió ${res.status}: ${detalle.slice(0, 180)}`
      if (res.status !== 404 && res.status !== 429 && res.status !== 503) break
    } catch (err) {
      ultimoError = err instanceof Error ? err.message : 'Gemini no respondió'
    }
  }

  throw new Error(ultimoError)
}

export const preguntaSchema = z.object({
  pregunta: z.string().trim().min(8).max(280),
})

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

type PedidoLab = {
  idea: string
  tipo: string
  plazo: string
  aclaracion?: string
}

function pedidoBase(input: PedidoLab): string {
  const lineas = [
    `Idea: ${input.idea}`,
    `Tipo de proyecto: ${TIPOS[input.tipo] || input.tipo}`,
    `Plazo deseado: ${PLAZOS[input.plazo] || input.plazo}`,
  ]
  if (input.aclaracion?.trim()) lineas.push(`Aclaración: ${input.aclaracion.trim()}`)
  return lineas.join('\n')
}

async function jsonConReintento<T>(
  systemBase: string,
  pedido: string,
  parse: (data: unknown) => T
): Promise<T> {
  let anterior = ''
  for (let intento = 0; intento < 2; intento++) {
    const system =
      intento === 0
        ? systemBase
        : `${systemBase}\n\nEl intento anterior no era JSON válido. Respondé únicamente el objeto JSON.\n${anterior.slice(0, 500)}`
    const texto = await generarTexto({
      system,
      contents: [{ role: 'user', parts: [{ text: pedido }] }],
      json: true,
    })
    try {
      return parse(extraerJson(texto))
    } catch {
      anterior = texto
    }
  }
  throw new Error('La respuesta no llegó en un formato válido')
}

/**
 * Una sola pregunta de ajuste, citando la idea.
 */
export async function generarPregunta(input: PedidoLab): Promise<string> {
  const data = await jsonConReintento(PROMPT_PREGUNTA, pedidoBase(input), (raw) =>
    preguntaSchema.parse(raw)
  )
  return data.pregunta
}

/**
 * Pide una propuesta y la valida. Si el JSON no cierra, reintenta una vez.
 */
export async function generarPropuesta(input: PedidoLab): Promise<Propuesta> {
  return jsonConReintento(PROMPT_LABORATORIO, pedidoBase(input), (raw) =>
    propuestaSchema.parse(raw)
  )
}

/**
 * Corrige una propuesta ya armada según la nota del usuario.
 */
export async function generarAjuste(
  input: PedidoLab & { ajuste: string; propuestaPrevia: Propuesta }
): Promise<Propuesta> {
  const pedido = `${pedidoBase(input)}\nNota de ajuste: ${input.ajuste.trim()}\nPropuesta anterior:\n${JSON.stringify(input.propuestaPrevia)}`
  return jsonConReintento(PROMPT_AJUSTE, pedido, (raw) => propuestaSchema.parse(raw))
}
