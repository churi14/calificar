/**
 * Destino permitido para un QR. Devuelve la URL lista para guardar, o null si no se acepta:
 * solo http/https (nada de javascript:, data:, etc.) y sin sitios para adultos.
 */
const ADULT = /porn|xvideos|xnxx|xhamster|redtube|youporn|brazzers|chaturbate|onlyfans|spankbang|(^|\.)xxx$/i

export function safeDestination(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim()
  if (!value || value.length > 2000) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname.includes('.') || ADULT.test(url.hostname)) return null
    return withScheme
  } catch {
    return null
  }
}

export const BAD_DESTINATION = 'Ese link no está permitido. Revisá que sea la dirección web de tu negocio.'
