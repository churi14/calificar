'use client'

/** Lista de productos de la caja: alta, importación, precios y descuentos. */
import { useState } from 'react'
import { PROMOS, type Product, type Promo } from '@/lib/till'
import type { TillBoxProps } from '@/components/dashboard/till-context'
import { call, tillChanged, useProducts } from './shared'

const card = 'rounded-2xl border border-zinc-200 bg-white p-5'
const field = 'rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-900'

const MAX_CHIPS = 5

export default function TillProducts({ programId, accessToken, isOwner }: TillBoxProps) {
  const { products } = useProducts(programId, accessToken)
  const [category, setCategory] = useState('todas')
  const [percent, setPercent] = useState('')
  const [csv, setCsv] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [fresh, setFresh] = useState({ name: '', price: '' })
  if (!isOwner) return null
  const categories = [...new Set(products.map(p => p.category))]
  const shown = products.filter(p => category === 'todas' || p.category === category)
  const url = '/api/fidelizacion/points/till/products'

  async function send(method: string, body: Record<string, unknown> | undefined, done: string, query = '') {
    const r = await call(accessToken, url + query, method, body && { program_id: programId, ...body })
    setMessage(r.ok ? done : r.error)
    tillChanged()
    return r.ok
  }
  const change = (id: string, patch: Partial<Product>) => send('PATCH', { id, ...patch }, '')

  async function raise() {
    const n = Number(percent)
    if (!n || !shown.length || !confirm(`¿Cambiar ${n}% el precio de ${shown.length} productos?`)) return
    if (await send('PATCH', { ids: shown.map(p => p.id), percent: n }, `Listo: ${shown.length} precios actualizados.`)) setPercent('')
  }

  /** Mismo descuento o promo para todos los que se están viendo */
  const promoAll = (promo: Promo) => send('PATCH', { ids: shown.map(p => p.id), promo }, promo ? `${promo} puesto en ${shown.length} productos.` : `Sin descuento en ${shown.length} productos.`)

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!fresh.name.trim() || !Number(fresh.price)) return
    if (await send('POST', { products: [{ name: fresh.name, price: Number(fresh.price) }] }, 'Producto agregado.')) setFresh({ name: '', price: '' })
  }

  /** Una línea por producto: código;nombre;precio;categoría (copiado de Excel también sirve) */
  async function importRows() {
    const rows = (csv ?? '').split('\n').flatMap(line => {
      const [code, name, price, cat] = line.split(/[;\t]/).map(v => v?.trim())
      const value = Number(price?.replace(/[$.\s]/g, '').replace(',', '.'))
      return code && name && value ? [{ code, name, price: value, category: cat }] : []
    })
    if (!rows.length) { setMessage('No encontré filas con código, nombre y precio.'); return }
    if (rows.length > 500) { setMessage('Cargá hasta 500 productos por vez.'); return }
    if (await send('POST', { products: rows }, `Se cargaron ${rows.length} productos.`)) setCsv(null)
  }

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-zinc-900">Productos ({products.length})</h3>
        <button onClick={() => setCsv(csv === null ? '' : null)} className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700">Importar de Excel</button>
      </div>
      <form onSubmit={add} className="mt-3 flex flex-wrap gap-2">
        <input aria-label="Producto nuevo" value={fresh.name} onChange={e => setFresh({ ...fresh, name: e.target.value })} placeholder="Producto sin código (ej: Pan 1 kg)" className={`${field} min-w-40 flex-1 py-2`} />
        <input aria-label="Precio del producto nuevo" inputMode="numeric" value={fresh.price} onChange={e => setFresh({ ...fresh, price: e.target.value.replace(/\D/g, '') })} placeholder="$" className={`${field} w-24 py-2`} />
        <button type="submit" className="rounded-lg bg-violet-600 px-4 text-xs font-bold text-white">Agregar</button>
      </form>
      {csv !== null && (
        <div className="mt-3">
          <textarea aria-label="Pegar productos" value={csv} onChange={e => setCsv(e.target.value)} rows={4} placeholder="7790000000073;Fideos 500 g;1500;Almacén" className={`${field} w-full`} />
          <button onClick={importRows} className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white">Cargar</button>
        </div>
      )}
      {/* Pocas categorías: botones. Muchas: desplegable, para no llenar la pantalla */}
      {categories.length > MAX_CHIPS ? (
        <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-zinc-600">
          Categoría
          <select value={category} onChange={e => { setCategory(e.target.value); setMessage('') }} className={`${field} min-w-48 py-2`}>
            <option value="todas">Todo ({products.length})</option>
            {[...categories].sort((x, y) => x.localeCompare(y)).map(c => <option key={c} value={c}>{c} ({products.filter(p => p.category === c).length})</option>)}
          </select>
        </label>
      ) : (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Categoría">
          {['todas', ...categories].map(c => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => { setCategory(c); setMessage('') }} className={`rounded-full px-3 py-1.5 text-xs font-bold ${category === c ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-500'}`}>
              {c === 'todas' ? 'Todo' : c}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 space-y-2 rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600">
        <p className="font-semibold">Cambiar los {shown.length} que ves</p>
        <div className="flex flex-wrap items-center gap-2">
          Subir precios
          <input aria-label="Porcentaje" inputMode="numeric" value={percent} onChange={e => setPercent(e.target.value.replace(/[^\d-]/g, ''))} placeholder="8" className={`${field} w-16`} />%
          <button onClick={raise} className="rounded-lg bg-zinc-900 px-3 py-1.5 font-bold text-white">Aplicar</button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          Descuento
          {PROMOS.map(([value, label]) => <button key={label} type="button" onClick={() => promoAll(value)} className="rounded-lg border border-zinc-200 bg-white px-2 py-1 font-semibold">{label}</button>)}
        </div>
      </div>
      {message && <p className="mt-2 text-xs font-semibold text-emerald-600">{message}</p>}
      <div className="mt-3 max-h-72 overflow-auto">
        <table className="w-full text-xs text-zinc-700">
          <thead><tr className="text-left text-zinc-400">{['Producto', 'Precio', 'Descuento', 'Botón', ''].map(h => <th key={h} className="pb-1 pr-2 font-semibold">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-zinc-100">
            {shown.map(p => (
              <tr key={p.id}>
                <td className="py-1.5 pr-2">{p.name}<span className="block text-zinc-400">{p.category}</span></td>
                <td className="pr-2"><input aria-label={`Precio de ${p.name}`} inputMode="numeric" key={p.price} defaultValue={p.price} onBlur={e => { const price = Number(e.target.value.replace(/\D/g, '')); if (price && price !== Number(p.price)) change(p.id, { price }) }} className={`${field} w-20`} /></td>
                <td className="pr-2">
                  <select aria-label={`Promo de ${p.name}`} value={p.promo} onChange={e => change(p.id, { promo: e.target.value as Promo })} className={field}>
                    {PROMOS.map(([value, label]) => <option key={label} value={value}>{label}</option>)}
                  </select>
                </td>
                <td><button aria-label={`Botón rápido para ${p.name}`} aria-pressed={p.fav} onClick={() => change(p.id, { fav: !p.fav })} className={`text-lg ${p.fav ? 'text-amber-500' : 'text-zinc-300'}`}>★</button></td>
                <td><button aria-label={`Borrar ${p.name}`} onClick={() => confirm(`¿Borrar ${p.name}?`) && send('DELETE', undefined, 'Producto borrado.', `?program_id=${programId}&id=${p.id}`)} className="px-1 text-lg leading-none text-red-300 hover:text-red-500">×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
