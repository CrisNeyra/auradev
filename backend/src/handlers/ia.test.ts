import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleChat } from './chat.js'
import { handleLaboratorio } from './laboratorio.js'
import type { HttpRequestLike, HttpResponseLike } from '../types/http.js'

const mockCheckRateLimit = vi.fn()
const mockConfigurado = vi.fn()
const mockTexto = vi.fn()
const mockPregunta = vi.fn()
const mockPropuesta = vi.fn()
const mockAjuste = vi.fn()

vi.mock('../rateLimit.js', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  clientIp: () => '127.0.0.1',
}))

vi.mock('../ai/gemini.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../ai/gemini.js')>()
  return {
    ...actual,
    geminiConfigurado: () => mockConfigurado(),
    generarTexto: (...args: unknown[]) => mockTexto(...args),
    generarPregunta: (...args: unknown[]) => mockPregunta(...args),
    generarPropuesta: (...args: unknown[]) => mockPropuesta(...args),
    generarAjuste: (...args: unknown[]) => mockAjuste(...args),
  }
})

vi.mock('../utils/logger.js', () => ({
  logError: vi.fn(),
}))

function createRes() {
  const req: HttpRequestLike = {
    body: {},
    headers: {},
    socket: { remoteAddress: '127.0.0.1' },
  }
  const res: HttpResponseLike & {
    statusCode: number
    body: unknown
  } = {
    statusCode: 200,
    body: undefined,
    setHeader() {
      return this
    },
    status(code: number) {
      this.statusCode = code
      return this
    },
    json(data: unknown) {
      this.body = data
      return this
    },
    end() {
      return this
    },
  }
  return { req, res }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockCheckRateLimit.mockResolvedValue({
    limited: false,
    remaining: 4,
    resetAt: Date.now() + 60_000,
  })
  mockConfigurado.mockReturnValue(true)
})

describe('handleChat', () => {
  it('rechaza un historial vacío', async () => {
    const { req, res } = createRes()
    req.body = { mensajes: [] }
    await handleChat(req, res)
    expect(res.statusCode).toBe(400)
  })

  it('responde 503 si no hay clave', async () => {
    mockConfigurado.mockReturnValue(false)
    const { req, res } = createRes()
    req.body = { mensajes: [{ rol: 'user', texto: '¿Hacen CRM?' }] }
    await handleChat(req, res)
    expect(res.statusCode).toBe(503)
    expect(res.body).toMatchObject({ error: expect.stringMatching(/whatsapp/i) })
  })

  it('corta cuando se pasa del límite', async () => {
    mockCheckRateLimit.mockResolvedValue({
      limited: true,
      remaining: 0,
      resetAt: Date.now() + 60_000,
    })
    const { req, res } = createRes()
    req.body = { mensajes: [{ rol: 'user', texto: 'Hola' }] }
    await handleChat(req, res)
    expect(res.statusCode).toBe(429)
    expect(mockCheckRateLimit).toHaveBeenCalledWith('chat:127.0.0.1')
  })

  it('devuelve la respuesta del modelo', async () => {
    mockTexto.mockResolvedValue('Sí, armamos CRM a medida.')
    const { req, res } = createRes()
    req.body = { mensajes: [{ rol: 'user', texto: '¿Hacen CRM?' }] }
    await handleChat(req, res)
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ ok: true, respuesta: 'Sí, armamos CRM a medida.' })
  })
})

describe('handleLaboratorio', () => {
  const propuesta = {
    resumen: 'Una app de turnos para el consultorio.',
    plazo: 'Entre 8 y 12 semanas, como rango orientativo.',
    etapas: [
      { nombre: 'Alcance', detalle: 'Definir turnos y recordatorios.' },
      { nombre: 'Agenda', detalle: 'Armar la reserva.' },
      { nombre: 'Avisos', detalle: 'Sumar recordatorios.' },
    ],
    stack: ['React'],
    mejorasIa: ['Recordatorios según el hueco libre.', 'Reprogramación sugerida.'],
    siguientePaso: 'Escribinos para afinar el alcance.',
  }

  it('rechaza una idea vacía', async () => {
    const { req, res } = createRes()
    req.body = { fase: 'pregunta', idea: '   ', tipo: 'web', plazo: 'flexible' }
    await handleLaboratorio(req, res)
    expect(res.statusCode).toBe(400)
  })

  it('responde 503 si no hay clave', async () => {
    mockConfigurado.mockReturnValue(false)
    const { req, res } = createRes()
    req.body = { fase: 'pregunta', idea: 'Una web para un estudio', tipo: 'web', plazo: 'flexible' }
    await handleLaboratorio(req, res)
    expect(res.statusCode).toBe(503)
  })

  it('corta cuando se pasa del límite', async () => {
    mockCheckRateLimit.mockResolvedValue({
      limited: true,
      remaining: 0,
      resetAt: Date.now() + 60_000,
    })
    const { req, res } = createRes()
    req.body = { fase: 'pregunta', idea: 'Una web para un estudio', tipo: 'web', plazo: 'flexible' }
    await handleLaboratorio(req, res)
    expect(res.statusCode).toBe(429)
    expect(mockCheckRateLimit).toHaveBeenCalledWith('lab:127.0.0.1', { max: 12 })
  })

  it('pide una pregunta de ajuste', async () => {
    mockPregunta.mockResolvedValue('¿La web del estudio tiene que tomar turnos?')
    const { req, res } = createRes()
    req.body = { fase: 'pregunta', idea: 'Una web para un estudio', tipo: 'web', plazo: 'flexible' }
    await handleLaboratorio(req, res)
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({
      ok: true,
      fase: 'pregunta',
      pregunta: '¿La web del estudio tiene que tomar turnos?',
    })
    expect(mockPregunta).toHaveBeenCalledOnce()
    expect(mockPropuesta).not.toHaveBeenCalled()
    expect(mockAjuste).not.toHaveBeenCalled()
  })

  it('arma la propuesta con la aclaración', async () => {
    mockPropuesta.mockResolvedValue(propuesta)
    const { req, res } = createRes()
    req.body = {
      fase: 'propuesta',
      idea: 'Una web para un estudio',
      tipo: 'web',
      plazo: 'flexible',
      aclaracion: 'Sí, con turnos online.',
    }
    await handleLaboratorio(req, res)
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ ok: true, fase: 'propuesta', propuesta })
    expect(mockPropuesta).toHaveBeenCalledWith(
      expect.objectContaining({ aclaracion: 'Sí, con turnos online.' })
    )
    expect(mockAjuste).not.toHaveBeenCalled()
  })

  it('corrige la propuesta con la nota de ajuste', async () => {
    const corregida = { ...propuesta, resumen: 'Solo turnos, sin tienda.' }
    mockAjuste.mockResolvedValue(corregida)
    const { req, res } = createRes()
    req.body = {
      fase: 'ajuste',
      idea: 'Una web para un estudio',
      tipo: 'web',
      plazo: 'flexible',
      aclaracion: 'Sí, con turnos online.',
      ajuste: 'Sacá cualquier carrito.',
      propuestaPrevia: propuesta,
    }
    await handleLaboratorio(req, res)
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ ok: true, fase: 'ajuste', propuesta: corregida })
    expect(mockAjuste).toHaveBeenCalledOnce()
    expect(mockPropuesta).not.toHaveBeenCalled()
  })
})
