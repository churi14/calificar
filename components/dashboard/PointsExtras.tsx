'use client'

/** Puntos dobles, clientes que dejaron de venir y reportes (planes Varios locales y Caja integrada). */
import { useCallback, useEffect, useState } from 'react'
import { fmtARS } from '@/lib/plans'
import { call, useReload } from '@/components/dashboard/till/shared'

const card = 'rounded-2xl border border-zinc-200 bg-white p-5'
const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

type Rows = [string, number][]
type Data = {
  double_days: number[]
  double_available: boolean
  inactive: { id: string; name: string; phone: string | null; points: number; days: number }[]
  reports: { days: Rows; branches: Rows; clients: Rows; products: Rows }
}

function Bars({ title, rows }: { title: string; rows: Rows }) {
  const max = Math.max(1, ...rows.map(r => r[1]))
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-zinc-500">{title}</p>
      {rows.length === 0 ? <p className="text-sm text-zinc-400">Todavía no hay ventas.</p> : (
        <ul className="space-y-1.5">
          {rows.map(([label, value]) => (
            <li key={label} className="flex items-center gap-2 text-xs">
              <span className="w-28 shrink-0 truncate text-zinc-600">{label}</span>
              <span className="h-2 rounded-full bg-violet-500" style={{ width: `${(Math.max(0, value) / max) * 45}%` }} />
              <b className="tabular-nums text-zinc-800">{fmtARS(value)}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** "2026-12-07" → "Lun 7" */
const dayLabel = (iso: string) => { const d = new Date(`${iso}T12:00:00`); return `${DAYS[d.getDay()]} ${d.getDate()}` }

/** Sin plan que los incluya, no muestra nada */
export default function PointsExtras({ programId, accessToken, onDoubleChange }: { programId: string; accessToken: string; onDoubleChange?: () => void }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    if (!programId || !accessToken) return
    call(accessToken, `/api/fidelizacion/points/extras?program_id=${programId}`).then(r => setData(r.ok ? r.data as Data : null))
  }, [programId, accessToken])
  useReload(load)
  useEffect(() => setError(''), [programId])
  if (!data) return null

  async function toggle(day: number) {
    const days = data!.double_days.includes(day) ? data!.double_days.filter(d => d !== day) : [...data!.double_days, day]
    const r = await call(accessToken, '/api/fidelizacion/points/extras', 'PATCH', { program_id: programId, double_days: days })
    setError(r.error)
    load()
    onDoubleChange?.()
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {data.double_available && (
          <section className={card}>
            <h3 className="font-bold text-zinc-900">Puntos dobles</h3>
            <p className="mb-3 text-xs text-zinc-500">Elegí los días flojos: ese día cada compra suma el doble.</p>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((label, i) => (
                <button key={label} type="button" aria-pressed={data.double_days.includes(i)} onClick={() => toggle(i)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${data.double_days.includes(i) ? 'bg-violet-600 text-white' : 'bg-zinc-100 text-zinc-500'}`}>{label}</button>
              ))}
            </div>
            {data.double_days.includes(new Date().getDay()) && <p className="mt-3 text-sm font-bold text-violet-700">Hoy se suman puntos dobles.</p>}
            {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
          </section>
        )}
        <section className={card}>
          <h3 className="font-bold text-zinc-900">Dejaron de venir</h3>
          <p className="mb-2 text-xs text-zinc-500">Hace 30 días o más que no compran.</p>
          {data.inactive.length === 0 ? <p className="text-sm text-zinc-400">Nadie por ahora.</p> : (
            <ul className="max-h-60 divide-y divide-zinc-100 overflow-y-auto">
              {data.inactive.map(c => {
                const digits = (c.phone ?? '').replace(/\D/g, '')
                // Celular argentino: se le agrega 549 si no lo trae
                const phone = digits.startsWith('54') ? digits : `549${digits.replace(/^0/, '')}`
                return (
                  <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="text-zinc-800">{c.name}<span className="block text-xs text-zinc-400">hace {c.days} días</span></span>
                    {digits
                      ? <a target="_blank" rel="noopener noreferrer" href={`https://wa.me/${phone}?text=${encodeURIComponent(`¡Hola ${c.name.split(' ')[0]}! Hace rato que no te vemos. Tenés ${c.points} puntos para usar.`)}`} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white">WhatsApp</a>
                      : <span className="text-xs text-zinc-400">Sin celular</span>}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
      <section className={card}>
        <h3 className="mb-4 font-bold text-zinc-900">Reportes</h3>
        <div className="grid gap-6 md:grid-cols-2">
          <Bars title="Ventas, últimos 7 días" rows={data.reports.days.map(([d, v]) => [dayLabel(d), v])} />
          <Bars title="Mejores clientes, últimos 30 días" rows={data.reports.clients} />
          {data.reports.branches.length > 0 && <Bars title="Por local, últimos 30 días" rows={data.reports.branches} />}
          {data.reports.products.length > 0 && <Bars title="Lo más vendido, últimos 30 días" rows={data.reports.products} />}
        </div>
      </section>
    </div>
  )
}
