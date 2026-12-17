'use client'

import { useUnifiedQr } from '@/lib/use-unified-qr'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Program, Card } from '@/types/dashboard'

interface ViewClientesProps {
  cards: Card[]
  program: Program | undefined
  selectedProgram: string | null
  loading: boolean
  manualStamp: (id: string, name: string) => void
  accessToken: string
  /** Exportar la lista de clientes es del plan Pro en adelante */
  canExport?: boolean
  /** Se llama después de sumar a un cliente a mano, para recargar la lista */
  onClientAdded?: () => void
  onClientDeleted: (cardId: string) => void
  /** Lo que se escribió en el buscador del menú */
  initialSearch?: { q: string; n: number }
}

export default function ViewClientes({
  cards,
  program,
  selectedProgram,
  loading,
  manualStamp,
  accessToken,
  canExport = true,
  onClientAdded,
  onClientDeleted,
  initialSearch,
}: ViewClientesProps) {
  // El cliente mandó la captura de su reseña: se le carga un sello (una sola vez)
  async function rewardReview(cardId: string, name: string) {
    if (!confirm(`¿Ya viste la captura de la reseña de ${name}? Se le va a cargar un sello.`)) return
    const res = await fetch('/api/fidelizacion/review-reward', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify({ card_id: cardId, program_id: selectedProgram }),
    })
    if (!res.ok) {
      const d = await res.json().catch(() => ({}))
      alert(d.error ?? 'No se pudo cargar el sello')
    }
    onClientAdded?.()
  }

  const [search,        setSearch]        = useState(initialSearch?.q ?? '')
  const [filter,        setFilter]        = useState<'todos' | 'activo' | 'inactivo'>('todos')
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null)
  const [deleting,      setDeleting]      = useState(false)

  // ── Corregir datos o sellos de un cliente (solo el dueño) ──
  const canEdit = (program?.role ?? 'owner') === 'owner'
  const [editing,   setEditing]   = useState<{ id: string; name: string; phone: string; dni: string; stamps: number } | null>(null)
  const [editError, setEditError] = useState('')
  const [editSaving, setEditSaving] = useState(false)

  async function saveClient(e: React.FormEvent) {
    e.preventDefault()
    if (!editing) return
    setEditSaving(true)
    setEditError('')
    try {
      const res = await fetch('/api/fidelizacion/admin/clients', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ card_id: editing.id, name: editing.name, phone: editing.phone, dni: editing.dni, stamps: editing.stamps }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) setEditError(data.error ?? 'No se pudo guardar.')
      else { setEditing(null); onClientAdded?.() }
    } catch { setEditError('Sin conexión. Probá de nuevo.') }
    setEditSaving(false)
  }

  useEffect(() => { if (initialSearch?.n) setSearch(initialSearch.q) }, [initialSearch?.n]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Agregar un cliente a mano ──
  const [addOpen,   setAddOpen]   = useState(false)
  const [addName,   setAddName]   = useState('')
  const [addPhone,  setAddPhone]  = useState('')
  const [addSaving, setAddSaving] = useState(false)
  const [addError,  setAddError]  = useState('')

  async function addClient() {
    setAddSaving(true); setAddError('')
    try {
      const r = await fetch('/api/fidelizacion/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ program_id: selectedProgram, name: addName.trim(), phone: addPhone.trim() }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setAddError(d.error ?? 'No se pudo agregar al cliente'); setAddSaving(false); return }
      setAddOpen(false); setAddName(''); setAddPhone('')
      onClientAdded?.()
    } catch {
      setAddError('Error de red. Revisá tu conexión.')
    }
    setAddSaving(false)
  }

  const color   = program?.color_primary ?? '#7C3AED'
  const { qr: joinUrl, link: joinLink } = useUnifiedQr(selectedProgram, accessToken)

  async function deleteClient(cardId: string) {
    setDeleting(true)
    try {
      await fetch(`/api/fidelizacion/admin/clients?card_id=${cardId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      onClientDeleted(cardId)
    } catch { /* silent */ }
    setDeleting(false)
    setDeleteConfirm(null)
  }

  /** Descarga la lista de clientes (la que se ve filtrada) como CSV, listo para abrir en Excel */
  function exportClients() {
    const clean = (v: string | number | null | undefined) => {
      let t = String(v ?? '')
      if (/^[=+\-@]/.test(t)) t = `'${t}`          // evita que Excel lo tome como fórmula
      return `"${t.replace(/"/g, '""')}"`
    }
    const rows = [
      ['Nombre', 'Teléfono', 'Sellos actuales', 'Visitas totales', 'Cumpleaños', 'Cliente desde'],
      ...filtered.map(c => [
        c.name, c.phone, c.stamps, c.total_visits,
        c.birth_date ?? '',
        c.created_at ? new Date(c.created_at).toLocaleDateString('es-AR') : '',
      ]),
    ]
    const csv = String.fromCharCode(0xFEFF) + rows.map(r => r.map(clean).join(';')).join(String.fromCharCode(13, 10))
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `clientes-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const filtered = cards.filter(c => {
    const q = search.toLowerCase()
    const matchSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.phone ?? '').includes(q) ||
      (c.dni ? c.dni.includes(q) : false)
    if (filter === 'activo')   return matchSearch && c.stamps > 0
    if (filter === 'inactivo') return matchSearch && c.stamps === 0
    return matchSearch
  })

  return (
    <div className="p-4 md:p-8 w-full">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900 dark:text-white">Clientes</h1>
          <p className="text-zinc-400 text-sm mt-0.5">
            {cards.length === 0
              ? 'Nadie está inscrito en tu programa todavía.'
              : `${cards.length} clientes registrados.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {cards.length > 0 && (
            <button
              onClick={canExport ? exportClients : undefined}
              disabled={!canExport}
              title={canExport ? undefined : 'Exportar clientes es del plan Pro en adelante'}
              className="flex items-center gap-2 text-sm font-semibold border border-zinc-200 dark:border-gray-700 text-zinc-700 dark:text-gray-200 px-4 py-2.5 rounded-xl hover:bg-zinc-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {canExport ? '⬇ Exportar clientes' : '🔒 Exportar (Pro)'}
            </button>
          )}
          <button onClick={() => { setAddError(''); setAddOpen(true) }} className="flex items-center gap-2 text-sm font-bold text-white px-4 py-2.5 rounded-xl" style={{ background: '#7C3AED' }}>
            + Agregar un cliente
          </button>
        </div>
      </div>

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: 'rgba(24,24,27,0.55)' }} onClick={() => !addSaving && setAddOpen(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-sm p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <p className="text-lg font-extrabold text-zinc-900 dark:text-white mb-1">Agregar un cliente</p>
            <p className="text-xs text-zinc-500 dark:text-gray-400 mb-4">Se anota con su nombre y teléfono, igual que si escaneara el QR del local.</p>
            <input
              value={addName} onChange={e => setAddName(e.target.value)} placeholder="Nombre" aria-label="Nombre"
              className="w-full border-2 border-zinc-200 dark:border-gray-700 focus:border-violet-500 rounded-xl px-4 py-2.5 text-sm bg-white dark:bg-gray-800 text-zinc-900 dark:text-white focus:outline-none mb-2"
            />
            <input
              value={addPhone} onChange={e => setAddPhone(e.target.value)} placeholder="Teléfono (ej: 1155667788)" aria-label="Teléfono" inputMode="tel"
              className="w-full border-2 border-zinc-200 dark:border-gray-700 focus:border-violet-500 rounded-xl px-4 py-2.5 text-sm bg-white dark:bg-gray-800 text-zinc-900 dark:text-white focus:outline-none"
            />
            {addError && <p className="text-sm text-red-500 mt-2">{addError}</p>}
            <div className="flex gap-2 mt-4">
              <button onClick={() => setAddOpen(false)} disabled={addSaving} className="flex-1 py-2.5 rounded-xl text-sm font-semibold border border-zinc-200 dark:border-gray-700 text-zinc-600 dark:text-gray-300">Cancelar</button>
              <button onClick={addClient} disabled={addSaving || !addName.trim() || addPhone.replace(/\D/g, '').length < 6} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{ background: '#7C3AED' }}>
                {addSaving ? 'Agregando...' : 'Agregar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {cards.length === 0 ? (
        /* Empty state */
        <div className="bg-white dark:bg-gray-900 border border-zinc-100 dark:border-gray-800 rounded-2xl p-12 flex flex-col items-center text-center">
          <h2 className="text-xl font-extrabold text-zinc-900 dark:text-white mb-2">Empieza por que te escaneen.</h2>
          <p className="text-zinc-400 text-sm mb-8 max-w-sm">
            Mostrá el QR en el mostrador. La primera persona que lo escanee aparece acá con su nombre y sus sellos.
          </p>
          <div className="bg-zinc-50 dark:bg-gray-800 rounded-2xl border border-zinc-100 dark:border-gray-700 p-6 flex flex-col items-center gap-4">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(joinUrl)}&color=0F172A&bgcolor=FFFFFF&qzone=1`}
              alt="QR" width={160} height={160} className="rounded-xl"
            />
            <p className="font-semibold text-zinc-800 dark:text-gray-100 text-sm">
              {program?.name?.replace('Tarjeta de Sellos — ', '') ?? 'Tarjeta de sellos'}
            </p>
            <div className="flex gap-2 flex-wrap justify-center">
              <button onClick={() => window.open(joinLink, '_blank')}
                className="text-xs font-bold bg-zinc-900 dark:bg-zinc-700 text-white px-4 py-2 rounded-xl">
                Ampliar
              </button>
              <button onClick={() => navigator.clipboard.writeText(joinLink)}
                className="text-xs font-medium border border-zinc-200 dark:border-gray-700 text-zinc-600 dark:text-gray-300 px-4 py-2 rounded-xl hover:bg-zinc-50 dark:hover:bg-gray-800">
                Copiar
              </button>
              <a
                href={`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(joinUrl)}&color=0F172A&bgcolor=FFFFFF&qzone=1`}
                download="qr-calificar.png" target="_blank" rel="noopener noreferrer"
                className="text-xs font-medium border border-zinc-200 dark:border-gray-700 text-zinc-600 dark:text-gray-300 px-4 py-2 rounded-xl hover:bg-zinc-50 dark:hover:bg-gray-800 flex items-center gap-1">
                🖨️ Imprimir un cartel
              </a>
            </div>
          </div>
          <p className="text-xs text-zinc-400 mt-4">O agregá a alguien a mano ↑</p>
        </div>
      ) : (
        <>
          {/* Filtros + búsqueda */}
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <div className="flex gap-1 bg-zinc-100 dark:bg-gray-800 rounded-xl p-1">
              {([['todos', 'Todos'], ['activo', 'Activo'], ['inactivo', 'Inactivo']] as const).map(([id, label]) => (
                <button key={id} onClick={() => setFilter(id)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    filter === id
                      ? 'bg-white dark:bg-gray-700 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-gray-400 hover:text-zinc-700 dark:hover:text-gray-200'
                  }`}>
                  {label}{' '}
                  <span className="tabular-nums">
                    {id === 'todos'    ? cards.length
                    : id === 'activo'  ? cards.filter(c => c.stamps > 0).length
                    : cards.filter(c => c.stamps === 0).length}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex-1" />
            <div className="flex items-center gap-2 border border-zinc-200 dark:border-gray-700 rounded-xl px-3 py-2 bg-white dark:bg-gray-900">
              <span className="text-zinc-400 text-sm">🔍</span>
              <input
                type="text"
                placeholder="Buscar por nombre, teléfono o DNI..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="text-sm text-zinc-700 dark:text-gray-200 placeholder-zinc-400 dark:placeholder-gray-600 focus:outline-none w-56 bg-transparent"
              />
            </div>
          </div>

          {/* Tabla */}
          <div className="bg-white dark:bg-gray-900 border border-zinc-100 dark:border-gray-800 rounded-2xl overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <div className="w-8 h-8 border-4 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12 text-zinc-400">
                <p className="text-sm font-semibold">Sin resultados</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 dark:border-gray-800 bg-zinc-50 dark:bg-gray-800">
                    {['Cliente', 'Teléfono', 'Sellos', 'Visitas', 'Cumpleaños', 'Acciones'].map(h => (
                      <th key={h} className="text-left px-5 py-3 font-semibold text-zinc-400 dark:text-gray-500 text-[10px] uppercase tracking-wide">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-50 dark:divide-gray-800">
                  {filtered.map(c => (
                    <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-gray-800 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs flex-shrink-0"
                            style={{ backgroundColor: color }}>
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-semibold text-zinc-900 dark:text-white">{c.name}</span>
                          {c.review_state === 'claimed' && (
                            <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full whitespace-nowrap">📸 Reseña: esperando captura</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-zinc-500 dark:text-gray-400 text-xs">{c.phone}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <div className="w-16 bg-zinc-100 dark:bg-gray-700 rounded-full h-1.5">
                            <div
                              className="h-1.5 rounded-full"
                              style={{
                                width: `${Math.min((c.stamps / (program?.stamps_goal ?? 10)) * 100, 100)}%`,
                                backgroundColor: color,
                              }}
                            />
                          </div>
                          <span className="text-xs font-bold text-zinc-900 dark:text-white tabular-nums">
                            {c.stamps}/{program?.stamps_goal}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-zinc-500 dark:text-gray-400 text-xs text-center tabular-nums">
                        {c.total_visits}
                      </td>
                      <td className="px-5 py-4 text-zinc-500 dark:text-gray-400 text-xs">
                        {c.birth_date
                          ? (() => {
                              const [, m, d] = c.birth_date.split('-')
                              return `${parseInt(d)}/${parseInt(m)}`
                            })()
                          : '—'}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/fidelizacion/tarjeta?card=${c.id}&program=${selectedProgram}`}
                            className="text-xs text-violet-600 dark:text-violet-400 hover:underline font-medium">
                            Ver
                          </Link>
                          <button
                            onClick={() => manualStamp(c.id, c.name)}
                            className="text-xs bg-violet-100 dark:bg-violet-900 text-violet-700 dark:text-violet-300 hover:bg-violet-200 dark:hover:bg-violet-800 px-2.5 py-1 rounded-lg font-semibold transition-colors">
                            + Sello
                          </button>
                          {c.review_state === 'claimed' && (
                            <button
                              onClick={() => rewardReview(c.id, c.name)}
                              className="text-xs bg-emerald-100 text-emerald-700 hover:bg-emerald-200 px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap">
                              Sello por reseña
                            </button>
                          )}
                          {canEdit && (
                            <button
                              onClick={() => { setEditError(''); setEditing({ id: c.id, name: c.name, phone: c.phone ?? '', dni: c.dni ?? '', stamps: c.stamps }) }}
                              className="text-xs text-zinc-500 hover:text-zinc-800 px-2 py-1 rounded-lg font-semibold transition-colors hover:bg-zinc-100 dark:hover:bg-gray-800">
                              Editar
                            </button>
                          )}
                          <button
                            onClick={() => setDeleteConfirm({ id: c.id, name: c.name })}
                            className="text-xs text-red-400 hover:text-red-600 px-2 py-1 rounded-lg font-semibold transition-colors hover:bg-red-50 dark:hover:bg-red-950">
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* Editar cliente */}
      {editing && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form onSubmit={saveClient} className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-zinc-900 dark:text-white">Editar cliente</h2>
            {([['name', 'Nombre', 'text'], ['phone', 'Celular', 'tel'], ['dni', 'DNI (opcional)', 'numeric']] as const).map(([field, label, mode]) => (
              <label key={field} className="block text-xs font-semibold text-zinc-500">
                {label}
                <input inputMode={mode} value={editing[field]} onChange={e => setEditing({ ...editing, [field]: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500" />
              </label>
            ))}
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
              Sellos
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Quitar un sello" onClick={() => setEditing({ ...editing, stamps: Math.max(0, editing.stamps - 1) })} className="w-9 h-9 rounded-xl border border-zinc-200 dark:border-gray-700 text-lg text-zinc-700 dark:text-gray-200">−</button>
                <span className="w-6 text-center text-lg font-extrabold text-zinc-900 dark:text-white tabular-nums">{editing.stamps}</span>
                <button type="button" aria-label="Sumar un sello" onClick={() => setEditing({ ...editing, stamps: Math.min((program?.stamps_goal ?? 10) - 1, editing.stamps + 1) })} className="w-9 h-9 rounded-xl border border-zinc-200 dark:border-gray-700 text-lg text-zinc-700 dark:text-gray-200">+</button>
              </div>
            </div>
            {editError && <p role="alert" className="text-sm text-red-500">{editError}</p>}
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setEditing(null)} disabled={editSaving} className="flex-1 border border-zinc-200 dark:border-gray-700 text-zinc-600 dark:text-gray-300 font-semibold py-2.5 rounded-xl text-sm">Cancelar</button>
              <button type="submit" disabled={editSaving} className="flex-1 bg-violet-600 hover:bg-violet-500 text-white font-semibold py-2.5 rounded-xl text-sm disabled:opacity-50">{editSaving ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal confirmar eliminar */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-sm p-6">
            <p className="text-2xl mb-3">🗑️</p>
            <h2 className="text-lg font-extrabold text-zinc-900 dark:text-white mb-2">
              ¿Eliminar a {deleteConfirm.name}?
            </h2>
            <p className="text-sm text-zinc-500 dark:text-gray-400 mb-5">
              El cliente desaparecerá de tu lista. Si tiene la tarjeta guardada en el Wallet, seguirá viéndola pero no podrá acumular más sellos.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                disabled={deleting}
                className="flex-1 border border-zinc-200 dark:border-gray-700 text-zinc-600 dark:text-gray-300 font-semibold py-2.5 rounded-xl text-sm hover:bg-zinc-50 dark:hover:bg-gray-800 transition-colors">
                Cancelar
              </button>
              <button
                onClick={() => deleteClient(deleteConfirm.id)}
                disabled={deleting}
                className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors disabled:opacity-50">
                {deleting ? 'Eliminando…' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
