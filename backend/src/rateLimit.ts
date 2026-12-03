import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import {
  checkRateLimit as checkMemory,
  clientIp,
} from './rateLimitMemory.js'

const WINDOW_MS = 10 * 60 * 1000
const MAX = 5

const upstashLimiters = new Map<number, Ratelimit>()
let upstashUnavailable = false

function getUpstashLimiter(max: number) {
  if (upstashUnavailable) return null

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim()
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  if (!url || !token) return null

  const existente = upstashLimiters.get(max)
  if (existente) return existente

  const redis = new Redis({ url, token })
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(max, '10 m'),
    prefix: `auradev:rl:${max}`,
  })
  upstashLimiters.set(max, limiter)
  return limiter
}

/**
 * Rate limit distribuido (Upstash sliding window) con fallback en memoria.
 *
 * @param key - Clave (p. ej. `contacto:${ip}`)
 * @returns `limited`, `remaining` y `resetAt`
 */
export async function checkRateLimit(
  key: string,
  { windowMs = WINDOW_MS, max = MAX } = {}
) {
  const limiter = getUpstashLimiter(max)

  if (limiter) {
    try {
      const result = await limiter.limit(key)
      return {
        limited: !result.success,
        remaining: result.remaining,
        resetAt: result.reset,
      }
    } catch {
      // Upstash caído / DNS inválido: no tumbar la API; seguir en memoria.
      upstashUnavailable = true
    }
  }

  return checkMemory(key, { windowMs, max })
}

/** Reexporta `clientIp` desde el módulo en memoria. */
export { clientIp }
