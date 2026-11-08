import type { HttpRequestLike, HttpResponseLike } from '../backend/src/types/http.js'

/**
 * Endpoint serverless `POST /api/chat`.
 * Imports de backend en dinámico: Vercel empaqueta `api/*.ts` como CJS.
 */
export default async function handler(
  req: HttpRequestLike,
  res: HttpResponseLike
) {
  const { applyCorsHeaders } = await import('../backend/src/cors.js')
  const { loadEnv } = await import('../backend/src/env.js')
  loadEnv()
  applyCorsHeaders(req, res)

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido.' })
  }

  const { handleChat } = await import('../backend/src/handlers/chat.js')
  return handleChat(req, res)
}
