'use client'

/** Ventas del local, gastos y cierre de caja. */
import { useCallback, useEffect, useState } from 'react'
import { fmtARS } from '@/lib/plans'
import { METHODS, METHOD_KEYS, type Expense, type Sale } from '@/lib/till'
import type { TillBoxProps } from '@/components/dashboard/till-context'
import { call, digits, input, tillChanged, useReload } from './shared'

export default function TillRecords({ programId, accessToken, branchId, local, isOwner, onSale }: TillBoxProps) {
  const [sales, setSales] = useState<Sale[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [period, setPeriod] = useState<'hoy' | 'semana' | 'mes'>('hoy')
  const [opening, setOpening] = useState('')
  const [counted, setCounted] = useState('')
  const [panel, setPanel] = useState<'' | 'close' | 'expense'>('')
  const [concept, setConcept] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const openingKey = `caja_apertura_${programId}_${branchId ?? 'principal'}`
  useEffect(() => setOpening(localStorage.getItem(openingKey) ?? ''), [openingKey])

  const load = useCallback(() => {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    const from = new Date(start.getTime() - (period === 'hoy' ? 0 : period === 'semana' ? 6 : 29) * 86_400_000)
    const where = `program_id=${programId}&branch_id=${branchId ?? ''}`
    call(accessToken, `/api/fidelizacion/points/till/sales?${where}&from=${from.toISOString()}`).then(r => { setSales(r.data.sales ?? []); setError(r.error) })
    call(accessToken, `/api/fidelizacion/points/till/expenses?${where}&from=${start.toISOString()}`).then(r => setExpenses(r.data.expenses ?? []))
  }, [programId, accessToken, branchId, period])
  useReload(load)

  const today = new Date().toDateString()
  const shown = sales
  const sum = (list: Sale[]) => list.reduce((a, s) => a + (s.voided_at ? 0 : Number(s.paid)), 0)
  const todaySales = sales.filter(s => new Date(s.created_at).toDateString() === today)
  const spent = expenses.reduce((a, x) => a + Number(x.amount), 0)
  const expected = Number(opening || 0) + sum(todaySales.filter(s => s.method === 'efectivo')) - spent
  const diff = Number(counted) - expected

  const summary = [
    `Cierre de caja · ${local} · ${new Date().toLocaleDateString('es-AR')}`,
    `Vendido: ${fmtARS(sum(todaySales))} (${todaySales.filter(s => !s.voided_at).length} ventas)`,
    ...METHOD_KEYS.map(m => `${METHODS[m]}: ${fmtARS(sum(todaySales.filter(s => s.method === m)))}`),
    `Gastos y retiros: ${fmtARS(spent)}`,
    `Efectivo que tiene que haber: ${fmtARS(expected)}`,
    counted ? (diff === 0 ? 'La caja cierra justo' : diff > 0 ? `Sobran ${fmtARS(diff)}` : `Faltan ${fmtARS(-diff)}`) : '',
  ].filter(Boolean).join('\n')

  async function addExpense(e: React.FormEvent) {
    e.preventDefault()
    if (!concept.trim() || !Number(amount)) return
    const r = await call(accessToken, '/api/fidelizacion/points/till/expenses', 'POST', { program_id: programId, branch_id: branchId, concept, amount: Number(amount) })
    setError(r.error)
    if (r.ok) { setConcept(''); setAmount(''); tillChanged() }
  }

  async function voidSale(s: Sale) {
    if (!confirm(`¿Anular la venta de ${fmtARS(Number(s.paid))}?`)) return
    const r = await call(accessToken, `/api/fidelizacion/points/till/sales?program_id=${programId}&id=${s.id}`, 'DELETE')
    setError(r.error)
    if (r.ok) { tillChanged(); onSale() }
  }

  function exportCsv() {
    const rows = [['Fecha', 'Local', 'Medio', 'Cliente', 'Total', 'Descuento', 'Cobrado', 'Estado'],
      ...shown.map(s => [new Date(s.created_at).toLocaleString('es-AR'), local, METHODS[s.method], s.client_name ?? '', s.total, s.discount, s.paid, s.voided_at ? 'Anulada' : 'OK'])]
    const csv = String.fromCharCode(0xFEFF) + rows.map(r => r.map(v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(';')).join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = 'ventas.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold text-zinc-900">Ventas</h3>
        <select aria-label="Período" value={period} onChange={e => setPeriod(e.target.value as typeof period)} className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs">
          <option value="hoy">Hoy</option><option value="semana">Últimos 7 días</option><option value="mes">Últimos 30 días</option>
        </select>
      </div>
      <p className="mt-2 text-3xl font-extrabold tabular-nums text-zinc-900">{fmtARS(sum(shown))}</p>
      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
        {METHOD_KEYS.map(m => (
          <div key={m} className="flex justify-between gap-2">
            <dt className="text-zinc-500">{METHODS[m]}</dt>
            <dd className="font-bold tabular-nums text-zinc-800">{fmtARS(sum(shown.filter(s => s.method === m)))}</dd>
          </div>
        ))}
      </dl>

      {shown.length === 0 ? <p className="py-6 text-center text-sm text-zinc-400">No hay ventas en este período.</p> : (
        <ul className="mt-3 max-h-60 divide-y divide-zinc-100 overflow-y-auto border-t border-zinc-100">
          {shown.map(s => (
            <li key={s.id} className={`flex items-center gap-3 py-2 ${s.voided_at ? 'text-zinc-400 line-through' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-zinc-800">{s.client_name ?? 'Sin DNI'}</p>
                <p className="text-xs text-zinc-400">{new Date(s.created_at).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · {METHODS[s.method]}</p>
              </div>
              <span className="text-sm font-bold tabular-nums text-zinc-900">{fmtARS(Number(s.paid))}</span>
              <span className="w-11 text-right">{!s.voided_at && isOwner && <button onClick={() => voidSale(s)} className="text-xs font-semibold text-red-400 hover:text-red-600">Anular</button>}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => setPanel(panel === 'close' ? '' : 'close')} className="flex-1 rounded-xl bg-zinc-900 px-3 py-2.5 text-xs font-bold text-white">Cerrar caja</button>
        <button onClick={() => setPanel(panel === 'expense' ? '' : 'expense')} className="rounded-xl border border-zinc-200 px-3 py-2.5 text-xs font-semibold text-zinc-700">Gasto o retiro</button>
        <button onClick={exportCsv} className="rounded-xl border border-zinc-200 px-3 py-2.5 text-xs font-semibold text-zinc-700">Exportar</button>
      </div>

      {panel === 'expense' && (
        <div className="mt-3 rounded-2xl border border-zinc-200 p-4">
          <form onSubmit={addExpense} className="flex flex-wrap gap-2">
            <input aria-label="Concepto" value={concept} onChange={e => setConcept(e.target.value)} placeholder="En qué (ej: proveedor)" className={`${input} flex-1`} />
            <input aria-label="Monto del gasto" inputMode="numeric" value={amount} onChange={e => setAmount(digits(e.target.value))} placeholder="$" className={`${input} w-28`} />
            <button type="submit" className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white">Anotar</button>
          </form>
          <ul className="mt-2 text-xs text-zinc-600">
            {expenses.map(x => <li key={x.id} className="flex justify-between py-1"><span>{x.concept}</span><b>− {fmtARS(Number(x.amount))}</b></li>)}
          </ul>
        </div>
      )}

      {panel === 'close' && (
        <div className="mt-3 space-y-3 rounded-2xl border border-zinc-200 p-4">
          <label className="block text-xs font-semibold text-zinc-600">Abriste con<input inputMode="numeric" value={opening} onChange={e => { setOpening(digits(e.target.value)); localStorage.setItem(openingKey, digits(e.target.value)) }} className={`${input} mt-1`} /></label>
          {spent > 0 && <p className="flex justify-between text-xs text-zinc-500">Gastos y retiros de hoy<b>− {fmtARS(spent)}</b></p>}
          <p className="flex items-baseline justify-between text-xs font-semibold text-zinc-600">Efectivo que tiene que haber<span className="text-xl font-extrabold text-zinc-900">{fmtARS(expected)}</span></p>
          <label className="block text-xs font-semibold text-zinc-600">Efectivo que contaste<input inputMode="numeric" value={counted} onChange={e => setCounted(digits(e.target.value))} className={`${input} mt-1`} /></label>
          {counted && <p className={`text-center text-lg font-extrabold ${diff === 0 ? 'text-emerald-700' : 'text-red-600'}`}>{diff === 0 ? 'La caja cierra justo' : diff > 0 ? `Sobran ${fmtARS(diff)}` : `Faltan ${fmtARS(-diff)}`}</p>}
          <a href={`https://wa.me/?text=${encodeURIComponent(summary)}`} target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-emerald-500 py-2.5 text-center text-xs font-bold text-white">Mandar cierre por WhatsApp</a>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
      <p className="mt-3 text-xs text-zinc-400">Registro interno: no es una factura.</p>
    </section>
  )
}
