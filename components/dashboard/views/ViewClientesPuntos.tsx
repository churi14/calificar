'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { fmtARS } from '@/lib/plans'
import { pesosAvailable, rulesFromRow } from '@/lib/points'
import { birthdayLabel, daysUntilBirthday } from '@/lib/birthdays'
import type { Program } from '@/types/dashboard'

type Client = {
  id: string; name: string | null; dni: string | null; phone: string | null; points: number
  birth_date: string | null; purchases: number; spent: number; last_purchase: string | null; branches: string[]
}

interface Props {
  program: Program | undefined
  selectedProgram: string
  accessToken: string
  /** Locales del negocio; 'main' es el principal */
  branches: { id: string; label: string }[]
  currentBranch: string
  /** El dueño ve todos los locales y puede borrar; el equipo no */
  isOwner: boolean
  onClientDeleted: (cardId: string) => void
  initialSearch?: { q: string; n: number }
}

/** Clientes de un programa de puntos: separados por local, con un solo saldo para todos */
export default function ViewClientesPuntos({ program, selectedProgram, accessToken, branches, currentBranch, isOwner, onClientDeleted, initialSearch }: Props) {
  const several = branches.length > 1
  const [scope, setScope] = useState(several ? currentBranch : 'all')
  const [clients, setClients] = useState<Client[] | null>(null)
  const [search, setSearch] = useState(initialSearch?.q ?? '')
  // Búsqueda hecha desde el menú lateral
  useEffect(() => { if (initialSearch?.n) setSearch(initialSearch.q) }, [initialSearch?.n, initialSearch?.q])
  const [error, setError] = useState('')
  const rules = rulesFromRow(program as unknown as Record<string, unknown>)

  useEffect(() => { setScope(several ? currentBranch : 'all') }, [currentBranch, several])

  const load = useCallback(async () => {
    setError(''); setClients(null)
    const r = await fetch(`/api/fidelizacion/points/clients?program_id=${selectedProgram}&branch=${scope}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) { setError(d.error ?? 'No se pudo cargar la lista.'); setClients([]); return }
    setClients(d.clients ?? [])
  }, [selectedProgram, accessToken, scope])

  useEffect(() => { load() }, [load])

  const label = (id: string) => branches.find(b => b.id === id)?.label ?? 'Principal'
  const text = search.trim().toLowerCase()
  const shown = (clients ?? []).filter(c => !text || (c.name ?? '').toLowerCase().includes(text) || (c.dni ?? '').includes(text))

  async function remove(client: Client) {
    if (!confirm(`¿Eliminar a ${client.name}? Deja de aparecer en todos los locales.`)) return
    const r = await fetch(`/api/fidelizacion/admin/clients?card_id=${client.id}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!r.ok) { setError('No se pudo eliminar.'); return }
    onClientDeleted(client.id)
    load()
  }

  function exportCsv() {
    const clean = (v: string | number | null) => {
      let t = String(v ?? '')
      if (/^[=+\-@]/.test(t)) t = `'${t}` // evita que Excel lo tome como fórmula
      return `"${t.replace(/"/g, '""')}"`
    }
    const rows = [
      ['Nombre', 'DNI', 'Celular', 'Puntos', 'Compras', 'Gastado', 'Última compra', 'Cumpleaños'],
      ...shown.map(c => [c.name, c.dni, c.phone, c.points, c.purchases, c.spent,
        c.last_purchase ? new Date(c.last_purchase).toLocaleDateString('es-AR') : '',
        c.birth_date ? birthdayLabel(c.birth_date) : '']),
    ]
    const csv = String.fromCharCode(0xFEFF) + rows.map(r => r.map(clean).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `clientes-puntos-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-4 md:p-8 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900">Clientes</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {clients === null ? 'Cargando…' : `${clients.length} ${clients.length === 1 ? 'cliente' : 'clientes'}${scope === 'all' ? '' : ` en ${label(scope)}`}`}
          </p>
        </div>
        {shown.length > 0 && (
          <button onClick={exportCsv} className="text-sm font-semibold border border-zinc-200 text-zinc-700 px-4 py-2.5 rounded-xl hover:bg-zinc-50">
            ⬇ Exportar
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        {several && isOwner && (
          <div className="flex flex-wrap gap-1 bg-zinc-100 rounded-xl p-1" role="tablist" aria-label="Local">
            {[...branches, { id: 'all', label: 'Todos los locales' }].map(b => (
              <button
                key={b.id}
                role="tab"
                aria-selected={scope === b.id}
                onClick={() => setScope(b.id)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${scope === b.id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}
        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Buscar por nombre o DNI"
          aria-label="Buscar clientes"
          className="ml-auto w-64 max-w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm focus:outline-none focus:border-violet-400"
        />
      </div>

      {several && <p className="text-xs text-zinc-500 mb-3">Los puntos son uno solo: lo que suma en un local lo puede usar en cualquiera.</p>}
      {error && <p className="text-sm text-red-500 mb-3">{error}</p>}

      <div className="bg-white border border-zinc-100 rounded-2xl overflow-x-auto">
        {clients !== null && shown.length === 0 ? (
          <p className="text-center py-12 text-sm text-zinc-400">
            {text ? 'Sin resultados' : 'Todavía no hay clientes acá. Aparecen cuando cargás sus compras en la caja.'}
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50 text-left text-[10px] uppercase tracking-wide text-zinc-400">
                {['Cliente', 'DNI', 'Puntos', scope === 'all' ? 'Compras' : 'Compras acá', 'Última compra', ''].map(h => (
                  <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-50">
              {shown.map(c => {
                const birthday = daysUntilBirthday(c.birth_date)
                const others = c.branches.filter(b => b !== scope)
                return (
                  <tr key={c.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-zinc-900">
                        {c.name}
                        {birthday === 0 && <span className="ml-2 text-[10px] font-bold bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full">🎂 Hoy cumple</span>}
                      </p>
                      {several && others.length > 0 && (
                        <p className="text-xs text-zinc-400">{scope === 'all' ? 'Compra en' : 'También en'}: {others.map(label).join(', ')}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-500 tabular-nums">{c.dni}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-zinc-900 tabular-nums">{c.points.toLocaleString('es-AR')}</p>
                      <p className="text-xs text-zinc-400">{fmtARS(pesosAvailable(c.points, rules))} de descuento</p>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      <p className="tabular-nums">{c.purchases}</p>
                      {c.spent > 0 && <p className="text-xs text-zinc-400">{fmtARS(c.spent)}</p>}
                    </td>
                    <td className="px-4 py-3 text-zinc-500 text-xs">{c.last_purchase ? new Date(c.last_purchase).toLocaleDateString('es-AR') : '—'}</td>
                    <td className="px-4 py-3 text-right">
                      {isOwner && <button onClick={() => remove(c)} className="text-xs font-semibold text-red-400 hover:text-red-600">Eliminar</button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
