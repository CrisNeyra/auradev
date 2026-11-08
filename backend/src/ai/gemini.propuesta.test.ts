import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generarPropuesta } from './gemini.js'

const propuesta = {
  resumen: 'Una tienda simple para vender por WhatsApp, con catálogo y pedido.',
  plazo: 'Entre 6 y 10 semanas, como rango orientativo.',
  etapas: [
    { nombre: 'Alcance', detalle: 'Definir catálogo y forma de pago.' },
    { nombre: 'Tienda', detalle: 'Armar el catálogo y el pedido.' },
  ],
  stack: ['React'],
  mejorasIa: [
    'Descripciones de producto a partir de fotos.',
    'Respuestas frecuentes en el chat de ventas.',
  ],
  siguientePaso: 'Escribinos para afinar el alcance.',
}

function respuestaGemini(texto: string) {
  return {
    ok: true,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: texto }] } }],
    }),
  }
}

describe('generarPropuesta', () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'clave-de-prueba'
    process.env.GEMINI_MODEL = 'gemini-2.5-flash'
    vi.restoreAllMocks()
  })

  it('reintenta una vez si el primer JSON no cierra', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'esto no es json' }] } }],
        }),
      })
      .mockResolvedValueOnce(respuestaGemini(JSON.stringify(propuesta)))
    vi.stubGlobal('fetch', fetchMock)

    const resultado = await generarPropuesta({
      idea: 'Una tienda de remeras',
      tipo: 'ecommerce',
      plazo: '1-3-meses',
    })

    expect(resultado.resumen).toBe(propuesta.resumen)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    vi.unstubAllGlobals()
  })
})
