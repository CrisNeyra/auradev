/**
 * En desarrollo el API vive en el backend (4000). En producción, mismo origen.
 */
export const API_URL = (
  import.meta.env.DEV
    ? import.meta.env.VITE_API_URL || 'http://localhost:4000'
    : ''
).replace(/\/$/, '')

export async function leerError(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => ({}))
  if (data && typeof data.error === 'string' && data.error.trim()) return data.error
  return fallback
}
