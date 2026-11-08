import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleChat } from './chat.js'
import { handleLaboratorio } from './laboratorio.js'
import type { HttpRequestLike, HttpResponseLike } from '../types/http.js'

const mockCheckRateLimit = vi.fn()
const mockConfigurado = vi.fn()
const mockTexto = vi.fn()
const mockPropuesta = vi.fn()

vi.mock('../rateLimit.js', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  clientIp: () => '127.0.0.1',
}))

vi.mock('../ai/gemini.js', () => ({
  geminiConfigurado: () => mockConfigurado(),
  generarTexto: (...args: unknown[]) => mockTexto(...args),
  generarPropuesta: (...args: unknown[]) => mockPropuesta(...args),
}))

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
  it('rechaza una idea vacía', async () => {
    const { req, res } = createRes()
    req.body = { idea: '   ', tipo: 'web', plazo: 'flexible' }
    await handleLaboratorio(req, res)
    expect(res.statusCode).toBe(400)
  })

  it('responde 503 si no hay clave', async () => {
    mockConfigurado.mockReturnValue(false)
    const { req, res } = createRes()
    req.body = { idea: 'Una web para un estudio', tipo: 'web', plazo: 'flexible' }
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
    req.body = { idea: 'Una web para un estudio', tipo: 'web', plazo: 'flexible' }
    await handleLaboratorio(req, res)
    expect(res.statusCode).toBe(429)
    expect(mockCheckRateLimit).toHaveBeenCalledWith('lab:127.0.0.1')
  })
})
