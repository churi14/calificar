'use client'

/** Caja integrada: productos y precios → total → DNI → cómo pagó. */
import { useState } from 'react'
import { fmtARS } from '@/lib/plans'
import { DEFAULT_POINTS_RULES, cleanDni, computeSale, isValidDni, pesosAvailable } from '@/lib/points'
import { METHODS, METHOD_KEYS, lineTotal, type Item, type Method, type Product } from '@/lib/till'
import type { TillBoxProps } from '@/components/dashboard/till-context'
import { call, digits, input, primary, tillChanged, useProducts } from './shared'

type Client = { id: string; name: string; points: number }

function Pay({ toPay, disabled, onPaid }: { toPay: number; disabled?: boolean; onPaid: (method: Method) => void }) {
  const [method, setMethod] = useState<Method>('efectivo')
  const [given, setGiven] = useState('')
  const change = Number(given) - toPay

  return (
    <div className="mt-4">
      <p className="mb-1.5 text-xs font-semibold text-zinc-600">Cómo paga</p>
      <div className="grid grid-cols-2 gap-2">
        {METHOD_KEYS.map(m => (
          <button key={m} type="button" aria-pressed={method === m} onClick={() => setMethod(m)} className={`rounded-xl border px-2 py-2.5 text-xs font-bold ${method === m ? 'border-violet-600 bg-violet-50 text-violet-800' : 'border-zinc-200 text-zinc-600'}`}>
            {METHODS[m]}
          </button>
        ))}
      </div>
      {method === 'efectivo' && (
        <div className="mt-3">
          <input aria-label="Con cuánto paga" inputMode="numeric" value={given} onChange={e => setGiven(digits(e.target.value))} placeholder="¿Con cuánto paga? (opcional)" className={input} />
          {given && <p className={`mt-2 text-lg font-bold ${change < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{change < 0 ? `Faltan ${fmtARS(-change)}` : `Vuelto: ${fmtARS(change)}`}</p>}
        </div>
      )}
      {(method === 'qr' || method === 'point') && <p className="mt-2 text-xs text-zinc-500">Cobralo con tu {method === 'qr' ? 'QR' : 'posnet'} y, cuando se apruebe, registrá la venta.</p>}
      <button type="button" disabled={disabled || (method === 'efectivo' && !!given && change < 0)} onClick={() => onPaid(method)} className={`${primary} mt-3 w-full text-lg`}>
        {method === 'qr' || method === 'point' ? `Ya pagó ${fmtARS(toPay)}` : `Cobrar ${fmtARS(toPay)}`}
      </button>
    </div>
  )
}

export default function TillBox({ programId, accessToken, branchId, onSale }: TillBoxProps) {
  const { products, rules: saved } = useProducts(programId, accessToken)
  const [busy, setBusy] = useState(false)
  const [lines, setLines] = useState<Item[]>([])
  const [entry, setEntry] = useState('')
  const [unknown, setUnknown] = useState<{ code: string; name: string; price: string } | null>(null)
  const [step, setStep] = useState<'items' | 'dni' | 'pay' | 'done'>('items')
  const [dni, setDni] = useState('')
  const [name, setName] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [client, setClient] = useState<Client | null>(null)
  const [usePoints, setUsePoints] = useState(false)
  const [off, setOff] = useState(0)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState({ paid: 0, client: '', earned: 0, balance: 0 })

  const rules = saved ?? DEFAULT_POINTS_RULES
  const subtotal = lines.reduce((a, l) => a + lineTotal(l), 0)
  const total = Math.round(subtotal * (100 - off) / 100)
  const discount = client && usePoints && rules.enabled ? Math.min(pesosAvailable(client.points, rules), total) : 0
  const sale = client && total > 0 && rules.enabled ? computeSale({ total, discount, balance: client.points, rules }) : null
  const toPay = sale?.ok ? sale.toPay : total

  function addLine(item: Omit<Item, 'qty'>, qty = 1) {
    setLines(list => {
      const i = list.findIndex(l => l.name === item.name && l.price === item.price && item.name !== 'Producto')
      return i < 0 ? [...list, { ...item, qty }] : list.map((l, n) => n === i ? { ...l, qty: l.qty + qty } : l)
    })
  }
  const addProduct = (p: Product) => addLine({ name: p.name, price: p.price, promo: p.promo })

  /** Enter: un precio ("1500" o "3x1500"), un código del escáner, o vacío para cobrar */
  function enter(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const text = entry.trim().toLowerCase()
    if (!text) { if (total > 0) setStep('dni'); return }
    if (/^\d{8,}$/.test(text)) {
      const p = products.find(x => x.code === text)
      if (p) addProduct(p)
      else setUnknown({ code: text, name: '', price: '' })
    } else {
      const m = text.match(/^(?:(\d{1,3})\s*[x*]\s*)?(\d{1,7})$/)
      if (!m || Number(m[2]) <= 0) { setError('Escribí un precio. Para varios iguales: 3x1500.'); return }
      addLine({ name: 'Producto', price: Number(m[2]), promo: '' }, Number(m[1] ?? 1))
    }
    setEntry('')
  }

  /** Producto nuevo: se carga una vez y la próxima vez lo reconoce */
  async function learn(e: React.FormEvent) {
    e.preventDefault()
    if (!unknown || !unknown.name.trim() || !Number(unknown.price) || busy) return
    setBusy(true)
    const item = { name: unknown.name.trim(), price: Number(unknown.price) }
    const r = await call(accessToken, '/api/fidelizacion/points/till/products', 'POST', { program_id: programId, products: [{ code: unknown.code, ...item }] })
    setBusy(false)
    // Aunque no se guarde, se cobra igual
    if (!r.ok) setError(r.error)
    addLine({ ...item, promo: '' })
    setUnknown(null)
    tillChanged()
  }

  async function search(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!isValidDni(cleanDni(dni))) { setError('El DNI tiene que tener 7 u 8 números.'); return }
    const r = await call(accessToken, `/api/fidelizacion/points/customer?program_id=${programId}&dni=${cleanDni(dni)}`)
    if (!r.ok) setError(r.error)
    else if (r.data.found) { setClient(r.data.customer); setNotFound(false); setStep('pay') }
    else setNotFound(true)
  }

  async function register(e: React.FormEvent) {
    e.preventDefault()
    const [first, ...rest] = name.trim().split(/\s+/)
    const r = await call(accessToken, '/api/fidelizacion/points/customer', 'POST',
      { program_id: programId, first_name: first, last_name: rest.join(' '), dni: cleanDni(dni), branch_id: branchId })
    if (!r.ok) { setError(r.error); return }
    setClient(r.data.customer); setNotFound(false); setStep('pay'); onSale()
  }

  async function finish(method: Method) {
    if (busy) return
    setBusy(true); setError('')
    const r = await call(accessToken, '/api/fidelizacion/points/till/sales', 'POST', {
      program_id: programId, branch_id: branchId, items: lines, off, method, card_id: client?.id ?? null, use_points: usePoints,
    })
    setBusy(false)
    if (!r.ok) { setError(r.error); return }
    setReceipt(r.data as typeof receipt)
    setStep('done')
    tillChanged()
    onSale()
  }

  function reset() {
    setLines([]); setEntry(''); setUnknown(null); setStep('items'); setDni(''); setName(''); setNotFound(false)
    setClient(null); setUsePoints(false); setOff(0); setError('')
  }

  if (step === 'done') {
    return (
      <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Venta cobrada</p>
        <p className="my-1 text-4xl font-extrabold tabular-nums text-emerald-900">{fmtARS(receipt.paid)}</p>
        {receipt.client && <p className="text-sm text-emerald-900">{receipt.client} sumó {receipt.earned} puntos. Tiene {receipt.balance}.</p>}
        <button autoFocus onClick={reset} className={`${primary} mt-4 w-full`}>Siguiente venta</button>
      </div>
    )
  }

  const offPicker = (
    <>
      <p className="mb-1.5 mt-3 text-xs font-semibold text-zinc-600">Descuento a toda la compra</p>
      <div className="flex gap-1 rounded-xl bg-zinc-100 p-1">
        {[0, 5, 10, 15].map(n => (
          <button key={n} type="button" aria-pressed={off === n} onClick={() => setOff(n)} className={`flex-1 rounded-lg py-2 text-xs font-semibold ${off === n ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500'}`}>{n ? `${n}%` : 'Sin'}</button>
        ))}
      </div>
    </>
  )

  const totalBar = (
    <div className="mt-3 flex items-baseline justify-between rounded-2xl bg-zinc-900 px-4 py-3 text-white">
      <span className="text-sm font-semibold">{step === 'pay' ? 'A cobrar' : 'Total'}</span>
      <span className="text-3xl font-extrabold tabular-nums">{fmtARS(step === 'pay' ? toPay : total)}</span>
    </div>
  )

  return (
    <div className="mt-1">
      {step === 'items' && (
        <>
          <p className="mb-3 text-sm text-zinc-500">Pasá el escáner o escribí cada precio y apretá Enter.</p>
          <form onSubmit={enter} className="flex gap-2">
            <input aria-label="Precio o código" autoFocus inputMode="numeric" value={entry} onChange={e => setEntry(e.target.value)} placeholder="Precio (1500 o 3x1500) o código" className={`${input} text-lg font-medium`} />
            <button type="submit" className="shrink-0 rounded-xl bg-violet-600 px-4 text-sm font-bold text-white">Agregar</button>
          </form>

          {products.some(p => p.fav) && (
            <div className="mt-2 grid grid-cols-3 gap-2">
              {products.filter(p => p.fav).map(p => (
                <button key={p.id} type="button" onClick={() => addProduct(p)} className="rounded-xl border border-zinc-200 px-2 py-2 text-left hover:border-violet-400">
                  <span className="block truncate text-xs font-bold text-zinc-800">{p.name}</span>
                  <span className="text-xs text-zinc-500">{fmtARS(p.price)}{p.promo ? ` · ${p.promo}` : ''}</span>
                </button>
              ))}
            </div>
          )}

          {unknown && (
            <form onSubmit={learn} className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <p className="mb-2 text-sm font-bold text-amber-900">Producto nuevo · {unknown.code}</p>
              <input aria-label="Nombre del producto" autoFocus value={unknown.name} onChange={e => setUnknown({ ...unknown, name: e.target.value })} placeholder="Nombre" className={input} />
              <input aria-label="Precio del producto" inputMode="numeric" value={unknown.price} onChange={e => setUnknown({ ...unknown, price: digits(e.target.value) })} placeholder="Precio" className={`${input} mt-2`} />
              <div className="mt-2 flex gap-2">
                <button type="submit" disabled={busy} className={`${primary} flex-1`}>Guardar y agregar</button>
                <button type="button" onClick={() => setUnknown(null)} className="px-3 text-xs font-semibold text-zinc-500">Cancelar</button>
              </div>
            </form>
          )}

          {lines.length > 0 && (
            <ul className="mt-3 max-h-56 divide-y divide-zinc-100 overflow-y-auto text-sm text-zinc-700">
              {lines.map((l, i) => (
                <li key={i} className="flex items-center justify-between gap-2 py-2">
                  <span>{l.qty > 1 ? `${l.qty} × ` : ''}{l.name}{lineTotal(l) < l.price * l.qty && <b className="ml-1.5 text-xs text-emerald-600">{l.promo.endsWith('%') ? `${l.promo} off` : l.promo}</b>}</span>
                  <span className="ml-auto font-bold tabular-nums">{fmtARS(lineTotal(l))}</span>
                  <button type="button" aria-label={`Quitar ${l.name}`} onClick={() => setLines(lines.filter((_, n) => n !== i))} className="px-1 text-lg leading-none text-red-400">×</button>
                </li>
              ))}
            </ul>
          )}
          {lines.length > 0 && offPicker}
          {totalBar}
          <button type="button" disabled={total <= 0} onClick={() => { setError(''); setStep('dni') }} className={`${primary} mt-3 w-full text-lg`}>Cobrar</button>
        </>
      )}

      {step === 'dni' && (
        <>
          {totalBar}
          <p className="mb-2 mt-4 text-sm font-bold text-zinc-900">¿Suma puntos? Pedile el DNI</p>
          <form onSubmit={search} className="flex gap-2">
            <input aria-label="DNI del cliente" autoFocus inputMode="numeric" value={dni} onChange={e => { setDni(e.target.value); setNotFound(false) }} placeholder="DNI" className={`${input} text-lg`} />
            <button type="submit" className="shrink-0 rounded-xl bg-violet-600 px-4 text-sm font-bold text-white">Buscar</button>
          </form>
          {notFound && (
            <form onSubmit={register} className="mt-3 rounded-2xl border border-violet-200 bg-violet-50 p-3">
              <p className="mb-2 text-sm font-bold text-zinc-900">Cliente nuevo</p>
              <input aria-label="Nombre" required autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Nombre y apellido" className={input} />
              <button type="submit" disabled={!name.trim()} className={`${primary} mt-2 w-full`}>Registrar y seguir</button>
            </form>
          )}
          <button type="button" onClick={() => { setClient(null); setError(''); setStep('pay') }} className="mt-3 w-full rounded-xl border border-zinc-200 py-3 text-sm font-bold text-zinc-700">No, cobrar sin puntos</button>
          <button type="button" onClick={() => setStep('items')} className="mt-1 w-full py-2 text-xs font-semibold text-zinc-500">Volver a los productos</button>
        </>
      )}

      {step === 'pay' && (
        <>
          {client && (
            <div className="mb-1 rounded-xl bg-violet-50 p-3 text-sm">
              <p className="font-bold text-violet-900">{client.name}</p>
              <p className="text-violet-700">{client.points} puntos · {fmtARS(pesosAvailable(client.points, rules))} disponibles</p>
              {rules.enabled && pesosAvailable(client.points, rules) > 0 && (
                <label className="mt-2 flex items-center gap-2 font-semibold text-zinc-800"><input type="checkbox" checked={usePoints} onChange={e => setUsePoints(e.target.checked)} /> Usar sus puntos</label>
              )}
            </div>
          )}
          {offPicker}
          {totalBar}
          <Pay toPay={toPay} disabled={busy} onPaid={finish} />
          <button type="button" onClick={() => { setClient(null); setUsePoints(false); setStep('dni') }} className="mt-1 w-full py-2 text-xs font-semibold text-zinc-500">Volver</button>
        </>
      )}
      {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
    </div>
  )
}

