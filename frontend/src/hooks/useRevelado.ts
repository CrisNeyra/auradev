import { useEffect, useState } from 'react'

/**
 * Escribe `texto` de a poco cuando `activo` es true.
 * Con reduced-motion lo muestra entero.
 */
export function useRevelado(texto: string, activo: boolean) {
  const [visto, setVisto] = useState(activo ? '' : texto)

  useEffect(() => {
    if (!activo) {
      setVisto(texto)
      return
    }

    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    if (reduce || texto.length === 0) {
      setVisto(texto)
      return
    }

    let i = 0
    setVisto('')
    const id = window.setInterval(() => {
      i = Math.min(texto.length, i + 3)
      setVisto(texto.slice(0, i))
      if (i >= texto.length) window.clearInterval(id)
    }, 16)

    return () => window.clearInterval(id)
  }, [texto, activo])

  return visto
}
