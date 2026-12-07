import { useCallback, useEffect, useState } from 'react'
import type { Product } from '@/lib/till'
import type { PointsRules } from '@/lib/points'

export const input = 'w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 focus:outline-none focus:border-violet-500'
export const primary = 'rounded-2xl bg-violet-600 px-4 py-3 font-extrabold text-white hover:bg-violet-500 disabled:opacity-40'
export const digits = (v: string) => v.replace(/\D/g, '')

/** Llamada a las APIs de la caja. Siempre devuelve algo: sin conexión también es un error legible */
export async function call(token: string, url: string, method = 'GET', body?: unknown) {
  try {
    const r = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    const data = await r.json().catch(() => ({}))
    return { ok: r.ok, data, error: r.ok ? '' : String(data.error ?? 'No se pudo completar.') }
  } catch {
    return { ok: false, data: {} as Record<string, any>, error: 'Sin conexión. Probá de nuevo.' }
  }
}

const CHANGED = 'till-changed'
export const tillChanged = () => window.dispatchEvent(new Event(CHANGED))

/** Vuelve a leer cuando se vende, se anota un gasto o se tocan productos */
export function useReload(load: () => void) {
  useEffect(() => {
    load()
    window.addEventListener(CHANGED, load)
    return () => window.removeEventListener(CHANGED, load)
  }, [load])
}

/** Productos y reglas. `available` queda en false si falta correr points_till.sql o el plan no la incluye */
export function useProducts(programId: string, token: string, enabled = true) {
  const [state, setState] = useState<{ available: boolean; products: Product[]; rules: PointsRules | null }>({ available: false, products: [], rules: null })
  const load = useCallback(() => {
    if (!enabled || !programId || !token) return
    call(token, `/api/fidelizacion/points/till/products?program_id=${programId}`).then(({ ok, data }) => {
      if (ok) setState({ available: !!data.available, products: data.products ?? [], rules: data.rules ?? null })
    })
  }, [programId, token, enabled])
  useReload(load)
  return state
}
