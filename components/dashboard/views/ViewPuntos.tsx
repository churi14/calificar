'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useTill } from '@/components/dashboard/till'
import PointsExtras from '@/components/dashboard/PointsExtras'
import { InstallAppButton } from '@/components/negocio/InstallApp'
import { fmtARS } from '@/lib/plans'
import {
  DEFAULT_POINTS_RULES, cashbackPercent, cleanDni, computeSale, doubled, earnedPoints, isValidDni, pesosAvailable,
  type PointsRules,
} from '@/lib/points'
import { birthDateFrom, birthdayLabel, daysUntilBirthday } from '@/lib/birthdays'

interface ViewPuntosProps {
  selectedProgram: string
  accessToken: string
  /** Sucursal en la que se registran las compras (null = Principal) */
  branchId?: string | null
  branchLabel?: string
  /** Solo el dueño puede cambiar las reglas */
  canConfigure?: boolean
  /** Se llama al registrar un cliente o una compra, para actualizar la lista de clientes */
  onActivity?: () => void
  /** Clientes que cumplen años hoy: el aviso para el comercio */
  birthdaysToday?: string[]
}

type Customer = { id: string; name: string; dni: string; phone: string | null; points: number; birth_date?: string | null }
type SaleDone = { customer_name: string; total: number; discount: number; to_pay: number; points_used: number; points_earned: number; balance: number; available_pesos: number }
type Movement = { id: string; amount: number; purchase_amount: number | null; discount_amount: number | null; created_at: string; loyalty_cards: { name: string; dni: string | null } | null }

const pts = (n: number) => `${Math.round(n).toLocaleString('es-AR')} ${Math.round(n) === 1 ? 'punto' : 'puntos'}`
const inputCls = 'w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-violet-400 transition'
const labelCls = 'block text-xs font-semibold text-zinc-600 mb-1.5'

/** Puntos por compra: para minimercados, despensas y kioscos. Cada $X de compra suma puntos que valen descuento. */
export default function ViewPuntos({
  selectedProgram,
  accessToken,
  branchId = null,
  branchLabel,
  canConfigure = true,
  onActivity,
  birthdaysToday = [],
}: ViewPuntosProps) {
  const till = useTill(selectedProgram, accessToken)
  // Con caja integrada las reglas y el QR se guardan plegados: ahí mandan la caja y las ventas
  const [showSettings, setShowSettings] = useState(false)
  const authHeaders: HeadersInit = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }

  // ── Reglas ──
  const [rules, setRules] = useState<PointsRules>(DEFAULT_POINTS_RULES)
  const [available, setAvailable] = useState(true)
  const [planOk, setPlanOk] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [cfg, setCfg] = useState({ spendStep: '1000', pointsPerStep: '10', redeemPoints: '100', redeemValue: '500' })
  const [cfgSaving, setCfgSaving] = useState(false)
  const [cfgMsg, setCfgMsg] = useState('')
  const [cfgError, setCfgError] = useState('')

  // ── Caja ──
  const [dni, setDni] = useState('')
  const [searching, setSearching] = useState(false)
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [notFound, setNotFound] = useState(false)
  // Alta abierta desde el botón, sin haber buscado antes: el DNI se carga en el mismo formulario
  const [manual, setManual] = useState(false)
  const [reg, setReg] = useState({ name: '', phone: '', day: '', month: '' })
  const [bday, setBday] = useState({ open: false, day: '', month: '' })
  const dniRef = useRef<HTMLInputElement>(null)
  const [registering, setRegistering] = useState(false)
  const [total, setTotal] = useState('')
  // Descuento propio del comercio, aparte del que dan los puntos
  const [off, setOff] = useState(0)
  const [mode, setMode] = useState<'none' | 'all' | 'custom'>('none')
  const [custom, setCustom] = useState('')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState<SaleDone | null>(null)
  const [error, setError] = useState('')

  // Día de puntos dobles: solo cambia cuánto suma la compra
  const [doubleToday, setDoubleToday] = useState(false)
  const [movements, setMovements] = useState<Movement[]>([])
  const [copied, setCopied] = useState(false)
  const [zoom, setZoom] = useState(false)

  const publicLink =
    typeof window !== 'undefined' ? `${window.location.origin}/puntos/${selectedProgram}` : `/puntos/${selectedProgram}`

  function applyRules(r: PointsRules) {
    setRules(r)
    setCfg({ spendStep: String(r.spendStep), pointsPerStep: String(r.pointsPerStep), redeemPoints: String(r.redeemPoints), redeemValue: String(r.redeemValue) })
  }

  function loadMovements() {
    fetch(`/api/fidelizacion/points/sale?program_id=${selectedProgram}`, { headers: authHeaders })
      .then(r => r.json())
      .then(d => setMovements(d.movements ?? []))
      .catch(() => {})
  }

  useEffect(() => {
    if (!selectedProgram || !accessToken) return
    fetch(`/api/fidelizacion/points/settings?program_id=${selectedProgram}`, { headers: authHeaders })
      .then(r => r.json())
      .then(d => {
        if (d.rules) applyRules(d.rules)
 setDoubleToday(!!d.double_today)
        setAvailable(d.available !== false)
        setPlanOk(d.plan_ok !== false)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
    loadMovements()
  }, [selectedProgram, accessToken]) // eslint-disable-line react-hooks/exhaustive-deps

  async function saveConfig(patch: Record<string, unknown>) {
    setCfgSaving(true); setCfgError(''); setCfgMsg('')
    const r = await fetch('/api/fidelizacion/points/settings', {
      method: 'POST', headers: authHeaders,
      body: JSON.stringify({ program_id: selectedProgram, ...patch }),
    })
    const d = await r.json().catch(() => ({}))
    setCfgSaving(false)
    if (!r.ok) { setCfgError(d.error ?? 'No se pudo guardar'); return }
    if (d.rules) applyRules(d.rules)
    setCfgMsg('Guardado')
    setTimeout(() => setCfgMsg(''), 2500)
  }

  function saveRules() {
    saveConfig({
      spend_step: Number(cfg.spendStep), points_per_step: Number(cfg.pointsPerStep),
      redeem_points: Number(cfg.redeemPoints), redeem_value: Number(cfg.redeemValue),
    })
  }

  function resetSale() {
    setCustomer(null); setNotFound(false); setManual(false); setDni(''); setTotal(''); setMode('none'); setCustom('')
    setDone(null); setError(''); setOff(0); setReg({ name: '', phone: '', day: '', month: '' }); setBday({ open: false, day: '', month: '' })
    // Listo para el siguiente de la fila
    setTimeout(() => dniRef.current?.focus(), 0)
  }

  async function search(e?: React.FormEvent) {
    e?.preventDefault()
    const clean = cleanDni(dni)
    setError(''); setDone(null); setCustomer(null); setNotFound(false)
    if (!isValidDni(clean)) { setError('El DNI tiene que tener 7 u 8 números.'); return }
    setSearching(true)
    const r = await fetch(`/api/fidelizacion/points/customer?program_id=${selectedProgram}&dni=${clean}`, { headers: authHeaders })
    const d = await r.json().catch(() => ({}))
    setSearching(false)
    if (!r.ok) { setError(d.error ?? 'No se pudo buscar'); return }
    if (d.found) { setCustomer(d.customer); setTotal(''); setMode('none'); setCustom('') }
    else setNotFound(true)
  }

  const withOff = (amount: number) => off ? Math.round(amount * (100 - off) / 100) : amount

  const offPicker = (
    <>
      <p className={`${labelCls} mt-3`}>Descuento del local</p>
      <div className="flex gap-1 p-1 bg-zinc-100 rounded-xl" role="group" aria-label="Descuento del local">
        {[0, 5, 10, 15].map(n => (
          <button key={n} type="button" aria-pressed={off === n} onClick={() => setOff(n)} className={`flex-1 py-2 rounded-lg text-xs font-semibold ${off === n ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>
            {n ? `${n}%` : 'Sin'}
          </button>
        ))}
      </div>
    </>
  )

  /** Alta en la caja: si ya cargó el total, registra al cliente y suma la compra en el mismo paso */
  async function register(e: React.FormEvent) {
    e.preventDefault()
    if (!isValidDni(cleanDni(dni))) { setError('El DNI tiene que tener 7 u 8 números.'); return }
    const birth = reg.day || reg.month ? birthDateFrom(reg.day, reg.month) : undefined
    if (birth === null) { setError('Revisá el día y el mes del cumpleaños.'); return }
    setRegistering(true); setError('')
    const [first, ...rest] = reg.name.trim().split(/\s+/)
    const r = await fetch('/api/fidelizacion/points/customer', {
      method: 'POST', headers: authHeaders,
      body: JSON.stringify({ program_id: selectedProgram, first_name: first, last_name: rest.join(' '), dni: cleanDni(dni), phone: reg.phone, birth_date: birth, branch_id: branchId }),
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) { setRegistering(false); setError(d.error ?? 'No se pudo registrar'); return }
    setNotFound(false); setManual(false)
    onActivity?.()
    const amount = Number(total.replace(',', '.'))
    // Si ya existía no se suma sola: primero que vea de quién es
    if (d.already) { setCustomer(d.customer); setError(`Ya estaba registrado como ${d.customer.name}. Revisá que sea y confirmá la compra.`) }
    else if (amount > 0) await sendSale(d.customer, withOff(amount), 0)
    else setCustomer(d.customer)
    setRegistering(false)
  }

  // ── Cuenta de la venta (la misma que hace el servidor al confirmar) ──
  const balance = customer?.points ?? 0
  const totalNum = withOff(Number(total.replace(',', '.')))
  const availablePesos = pesosAvailable(balance, rules)
  const hasTotal = Number.isFinite(totalNum) && totalNum > 0
  // El descuento nunca supera el total; mientras no haya total se muestra todo lo que tiene disponible
  const maxDiscount = hasTotal ? Math.min(availablePesos, Math.floor(totalNum)) : availablePesos
  const discount = mode === 'all' ? maxDiscount : mode === 'custom' ? Math.floor(Number(custom) || 0) : 0
  const preview = customer && total ? computeSale({ total: totalNum, discount, balance, rules: doubled(rules, doubleToday) }) : null

  /** Guarda la compra. Si falla, deja al cliente en pantalla para reintentar */
  async function sendSale(who: Customer, amount: number, off: number) {
    const r = await fetch('/api/fidelizacion/points/sale', {
      method: 'POST', headers: authHeaders,
      body: JSON.stringify({ program_id: selectedProgram, card_id: who.id, total: amount, discount: off, branch_id: branchId }),
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) { setCustomer(who); setError(d.error ?? 'No se pudo registrar la compra'); return }
    setDone(d)
    setCustomer(null)
    loadMovements()
    onActivity?.()
  }

  async function saveBirthday() {
    if (!customer) return
    const birth = birthDateFrom(bday.day, bday.month)
    if (!birth) { setError('Revisá el día y el mes del cumpleaños.'); return }
    setError('')
    const r = await fetch('/api/fidelizacion/points/customer', {
      method: 'PATCH', headers: authHeaders,
      body: JSON.stringify({ program_id: selectedProgram, card_id: customer.id, birth_date: birth }),
    })
    if (!r.ok) { setError('No se pudo guardar el cumpleaños.'); return }
    setCustomer({ ...customer, birth_date: birth })
    setBday({ open: false, day: '', month: '' })
    onActivity?.()
  }

  function startRegister() {
    resetSale()
    setNotFound(true); setManual(true)
  }

  async function confirmSale() {
    if (!customer || !preview || !preview.ok) return
    setSaving(true); setError('')
    await sendSale(customer, preview.total, preview.discount)
    setSaving(false)
  }

  function copyLink() {
    navigator.clipboard.writeText(publicLink).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const cfgRules: PointsRules = {
    enabled: rules.enabled,
    spendStep: Math.max(1, Math.floor(Number(cfg.spendStep)) || 1),
    pointsPerStep: Math.max(1, Math.floor(Number(cfg.pointsPerStep)) || 1),
    redeemPoints: Math.max(1, Math.floor(Number(cfg.redeemPoints)) || 1),
    redeemValue: Math.max(1, Math.floor(Number(cfg.redeemValue)) || 1),
  }
  const cfgComplete = [cfg.spendStep, cfg.pointsPerStep, cfg.redeemPoints, cfg.redeemValue].every(v => Number(v) > 0)
  const examplePurchase = cfgRules.spendStep * 10
  const examplePoints = earnedPoints(examplePurchase, cfgRules)
  const back = cashbackPercent(cfgRules)

  return (
    <div className="p-6 max-w-5xl mx-auto pt-8">
      <h2 className="text-2xl font-extrabold text-zinc-900 mb-1">Puntos por compra</h2>
      <p className="text-sm text-zinc-500 mb-8">
        Para minimercados, despensas y kioscos: el cliente suma puntos con cada compra y los usa como descuento en pesos.
      </p>
      {branchLabel && (
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 bg-violet-50 rounded-full px-3 py-1 -mt-5 mb-6">
          Las compras cuentan en: {branchLabel}
        </p>
      )}

      {!available && (
        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Falta correr la migración points_program.sql en la base de datos para poder usar esta sección.
        </p>
      )}
      {!planOk && (
        <p className="mb-6 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-600">
          Los puntos por compra no están incluidos en tu plan actual.
        </p>
      )}

      <InstallAppButton />

      {birthdaysToday.length > 0 && (
        <p role="status" className="mb-6 rounded-2xl border border-pink-200 bg-pink-50 px-5 py-4 text-sm text-pink-900">
          🎂 <b>Hoy {birthdaysToday.length === 1 ? 'cumple' : 'cumplen'}: {birthdaysToday.join(', ')}.</b> Si pasa a comprar, ofrecele algo.
        </p>
      )}

      <div className="grid lg:grid-cols-2 gap-8 items-start">
        {/* ── Caja ── */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h3 className="font-bold text-zinc-900 mb-1">{till?.Box ? 'Caja' : 'Sumar puntos'}</h3>

          {!loaded ? (
            <div className="h-24 bg-zinc-100 rounded-xl animate-pulse mt-3" />
          ) : till?.Box ? (
            <till.Box
              programId={selectedProgram} accessToken={accessToken} branchId={branchId} local={branchLabel ?? 'Principal'}
              key={`${selectedProgram}-${branchId}`} isOwner={canConfigure}
              onSale={() => { loadMovements(); onActivity?.() }}
            />
          ) : !rules.enabled ? (
            <p className="text-sm text-zinc-500 mt-2">
              {canConfigure
                ? 'Los puntos están apagados. Definí las reglas y prendelos en "Reglas de puntos" para empezar a registrar compras.'
                : 'Los puntos por compra están apagados en este negocio.'}
            </p>
          ) : done ? (
            <div className="mt-3">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-700 mb-1">Compra registrada</p>
                <p className="text-sm text-emerald-900">Cobrale a {done.customer_name}</p>
                <p className="text-4xl font-extrabold text-emerald-900 tabular-nums my-1">{fmtARS(done.to_pay)}</p>
                {done.discount > 0 && (
                  <p className="text-sm text-emerald-800">Total {fmtARS(done.total)} menos {fmtARS(done.discount)} de descuento</p>
                )}
              </div>
              <ul className="text-sm text-zinc-600 mt-4 space-y-1">
                {done.points_used > 0 && <li>Usó {pts(done.points_used)}.</li>}
                <li>Sumó {pts(done.points_earned)} con esta compra.</li>
                <li>
                  Le quedan <b>{pts(done.balance)}</b> ({fmtARS(done.available_pesos)} de descuento).
                </li>
              </ul>
              <button autoFocus onClick={resetSale} className="mt-5 w-full py-3 rounded-xl text-sm font-bold text-white" style={{ background: '#7C3AED' }}>
                Nueva compra
              </button>
            </div>
          ) : (
            <>
              {!manual && (
                <>
                <p className="text-sm text-zinc-500 mb-4">Pedile el DNI. El cliente no necesita celular ni QR.</p>
                <form onSubmit={search} className="flex gap-2">
                  <input
                    ref={dniRef}
                    autoFocus
                    value={dni}
                    onChange={e => { setDni(e.target.value); setNotFound(false); setCustomer(null); setTotal('') }}
                    inputMode="numeric"
                    placeholder="DNI del cliente"
                    aria-label="DNI del cliente"
                    className={`${inputCls} text-lg font-medium`}
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="px-5 rounded-xl text-sm font-bold text-white disabled:opacity-60 shrink-0"
                    style={{ background: '#7C3AED' }}
                  >
                    {searching ? 'Buscando…' : 'Buscar'}
                  </button>
                </form>

                  {!notFound && !customer && (
                    <button
                      type="button"
                      onClick={startRegister}
                      className="mt-3 w-full py-3 rounded-xl border-2 border-dashed border-violet-300 text-sm font-bold text-violet-700 hover:bg-violet-50 transition-colors"
                    >
                      + Registrar cliente nuevo
                    </button>
                  )}
                </>
              )}

              {/* Cliente nuevo: nombre y, si quiere, la compra, todo en un paso */}
              {notFound && (
                <form onSubmit={register} className="mt-4 rounded-2xl border border-violet-200 bg-violet-50 p-4">
                  <p className="text-sm font-bold text-zinc-900 mb-3">{manual ? 'Cliente nuevo' : `Cliente nuevo · DNI ${cleanDni(dni)}`}</p>
                  {manual && (
                    <>
                      <label className={labelCls} htmlFor="pt-new-dni">DNI</label>
                      <input id="pt-new-dni" required autoFocus value={dni} onChange={e => setDni(e.target.value)} inputMode="numeric" placeholder="Ej: 30123456" className={`${inputCls} text-lg mb-3`} />
                    </>
                  )}
                  <label className={labelCls} htmlFor="pt-name">Nombre</label>
                  <input id="pt-name" required autoFocus={!manual} value={reg.name} onChange={e => setReg(r => ({ ...r, name: e.target.value }))} placeholder="Ej: Rosa Gómez" className={`${inputCls} text-lg`} />

                  <label className={`${labelCls} mt-3`} htmlFor="pt-new-total">Total de la compra</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 text-lg">$</span>
                    <input id="pt-new-total" value={total} onChange={e => setTotal(e.target.value.replace(/[^\d.,]/g, ''))} inputMode="decimal" placeholder="0" className={`${inputCls} pl-9 text-lg font-medium`} />
                  </div>

                  {offPicker}

                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <div>
                      <p className={labelCls}>Cumpleaños (opcional)</p>
                      <div className="flex items-center gap-1">
                        <input aria-label="Día de cumpleaños" value={reg.day} onChange={e => setReg(r => ({ ...r, day: e.target.value.replace(/\D/g, '').slice(0, 2) }))} inputMode="numeric" placeholder="Día" className={`${inputCls} text-center`} />
                        <span className="text-zinc-400">/</span>
                        <input aria-label="Mes de cumpleaños" value={reg.month} onChange={e => setReg(r => ({ ...r, month: e.target.value.replace(/\D/g, '').slice(0, 2) }))} inputMode="numeric" placeholder="Mes" className={`${inputCls} text-center`} />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="pt-phone">Celular (opcional)</label>
                      <input id="pt-phone" type="tel" inputMode="tel" value={reg.phone} onChange={e => setReg(r => ({ ...r, phone: e.target.value }))} placeholder="Si lo deja" className={inputCls} />
                    </div>
                  </div>

                  <button type="submit" disabled={registering || !reg.name.trim()} className="mt-4 w-full py-4 rounded-2xl text-base font-extrabold text-white disabled:opacity-40" style={{ background: '#7C3AED' }}>
                    {registering
                      ? 'Guardando…'
                      : Number(total.replace(',', '.')) > 0
                        ? `Registrar y sumar ${pts(earnedPoints(withOff(Number(total.replace(',', '.'))), doubled(rules, doubleToday)))}`
                        : 'Registrar'}
                  </button>
                  <button type="button" onClick={resetSale} className="mt-2 w-full py-2 text-xs font-semibold text-zinc-500 hover:text-zinc-700">
                    Cancelar
                  </button>
                </form>
              )}

              {/* Cliente encontrado: la compra */}
              {customer && (
                <div className="mt-4">
                  <div className="rounded-2xl border border-violet-100 bg-violet-50 px-5 py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-bold text-violet-900 text-lg truncate">{customer.name}</p>
                      <p className="text-violet-600 text-xs">DNI {customer.dni}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-2xl font-extrabold text-violet-900 tabular-nums">{fmtARS(availablePesos)}</p>
                      <p className="text-violet-600 text-xs">de descuento · {pts(balance)}</p>
                    </div>
                  </div>

                  {customer.birth_date ? (
                    daysUntilBirthday(customer.birth_date) === 0 ? (
                      <p role="status" className="mt-3 rounded-2xl bg-pink-500 px-4 py-3 text-center text-sm font-extrabold text-white">🎂 ¡Hoy cumple años! Ofrecele algo.</p>
                    ) : daysUntilBirthday(customer.birth_date)! <= 7 ? (
                      <p className="mt-3 rounded-xl bg-pink-50 px-4 py-2 text-xs font-semibold text-pink-800">🎂 Cumple el {birthdayLabel(customer.birth_date)}</p>
                    ) : null
                  ) : bday.open ? (
                    <div className="mt-3 flex items-center gap-2">
                      <input aria-label="Día de cumpleaños" autoFocus value={bday.day} onChange={e => setBday(b => ({ ...b, day: e.target.value.replace(/\D/g, '').slice(0, 2) }))} inputMode="numeric" placeholder="Día" className={`${inputCls} text-center w-20`} />
                      <input aria-label="Mes de cumpleaños" value={bday.month} onChange={e => setBday(b => ({ ...b, month: e.target.value.replace(/\D/g, '').slice(0, 2) }))} inputMode="numeric" placeholder="Mes" className={`${inputCls} text-center w-20`} />
                      <button type="button" onClick={saveBirthday} className="rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-bold text-white">Guardar</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setBday(b => ({ ...b, open: true }))} className="mt-2 text-xs font-semibold text-violet-600 hover:text-violet-800">
                      + Anotar su cumpleaños
                    </button>
                  )}

                  <label className={`${labelCls} mt-4`} htmlFor="pt-total">Total de la compra</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 text-lg">$</span>
                    <input
                      id="pt-total"
                      autoFocus
                      value={total}
                      onChange={e => setTotal(e.target.value.replace(/[^\d.,]/g, ''))}
                      inputMode="decimal"
                      placeholder="0"
                      className={`${inputCls} pl-9 text-lg font-medium`}
                    />
                  </div>

                  {offPicker}

                  <p className={`${labelCls} mt-4`}>Usar sus puntos</p>
                  <div className="flex gap-1 p-1 bg-zinc-100 rounded-xl" role="group" aria-label="Uso del descuento">
                    {([['none', 'No usar'], ['all', `Usar todo (${fmtARS(maxDiscount)})`], ['custom', 'Otro monto']] as const).map(([id, text]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={mode === id}
                        disabled={id !== 'none' && availablePesos <= 0}
                        onClick={() => setMode(id)}
                        className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${mode === id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                  {mode === 'custom' && (
                    <div className="relative mt-2">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400">$</span>
                      <input
                        value={custom}
                        onChange={e => setCustom(e.target.value.replace(/\D/g, ''))}
                        inputMode="numeric"
                        placeholder={`Hasta ${maxDiscount.toLocaleString('es-AR')}`}
                        aria-label="Monto de descuento a usar"
                        className={`${inputCls} pl-9`}
                      />
                    </div>
                  )}

                  {preview && preview.ok && (
                    <div className="mt-4 rounded-2xl border border-zinc-200 p-4">
                      <div className="flex justify-between text-sm text-zinc-600"><span>Total</span><span className="tabular-nums">{fmtARS(preview.total)}</span></div>
                      <div className="flex justify-between text-sm text-zinc-600 mt-1"><span>Descuento</span><span className="tabular-nums">− {fmtARS(preview.discount)}</span></div>
                      <div className="flex justify-between items-baseline mt-2 pt-2 border-t border-zinc-100">
                        <span className="font-bold text-zinc-900">A cobrar</span>
                        <span className="text-3xl font-extrabold text-zinc-900 tabular-nums">{fmtARS(preview.toPay)}</span>
                      </div>
                      <p className="text-xs text-zinc-500 mt-2">
                        Suma {pts(preview.pointsEarned)}{preview.pointsUsed > 0 ? ` y usa ${pts(preview.pointsUsed)}` : ''}. Le quedan {pts(preview.balanceAfter)}.
                      </p>
                    </div>
                  )}
                  {preview && !preview.ok && total && <p className="text-xs text-red-500 mt-3">{preview.error}</p>}

                  <button
                    onClick={confirmSale}
                    disabled={!preview || !preview.ok || saving}
                    className="mt-4 w-full py-4 rounded-2xl font-extrabold text-lg text-white transition-all disabled:opacity-40"
                    style={{ background: '#7C3AED' }}
                  >
                    {saving ? 'Registrando…' : 'Confirmar compra'}
                  </button>
                  <button onClick={resetSale} className="mt-2 w-full py-2 text-xs font-semibold text-zinc-500 hover:text-zinc-700">
                    Cancelar
                  </button>
                </div>
              )}
              {error && <p className="text-sm text-red-500 mt-3">{error}</p>}
            </>
          )}
        </div>

        {/* ── Derecha: reglas, QR y movimientos ── */}
        <div className="space-y-6">
          {till?.Records && (
            <>
              <till.Records
                programId={selectedProgram} accessToken={accessToken} branchId={branchId} local={branchLabel ?? 'Principal'}
                isOwner={canConfigure} onSale={() => { loadMovements(); onActivity?.() }}
              />
              <button type="button" onClick={() => setShowSettings(v => !v)} aria-expanded={showSettings} className="w-full rounded-2xl border border-zinc-200 bg-white py-3 text-sm font-semibold text-zinc-600 hover:bg-zinc-50">
                {showSettings ? 'Ocultar reglas de puntos y QR' : 'Reglas de puntos y QR'}
              </button>
            </>
          )}

          {canConfigure && (!till?.Box || showSettings) && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-bold text-zinc-900">Reglas de puntos</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">Los puntos no vencen ni tienen tope: se van acumulando.</p>
                </div>
                <button
                  onClick={() => saveConfig({ enabled: !rules.enabled })}
                  disabled={cfgSaving || !available || !planOk}
                  aria-pressed={rules.enabled}
                  aria-label="Activar puntos por compra"
                  className={`relative w-12 h-6 rounded-full shrink-0 transition-colors ${rules.enabled ? 'bg-violet-600' : 'bg-zinc-300'} disabled:opacity-50`}
                >
                  <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${rules.enabled ? 'left-7' : 'left-1'}`} />
                </button>
              </div>

              <div className="mt-4 space-y-3 text-sm text-zinc-700">
                <div className="flex flex-wrap items-center gap-2">
                  <span>Cada</span>
                  <span className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">$</span>
                    <input aria-label="Pesos de compra" value={cfg.spendStep} onChange={e => setCfg(c => ({ ...c, spendStep: e.target.value.replace(/\D/g, '') }))} inputMode="numeric" className="w-24 rounded-lg border border-zinc-200 pl-6 pr-2 py-1.5 text-sm focus:outline-none focus:border-violet-400" />
                  </span>
                  <span>de compra suma</span>
                  <input aria-label="Puntos que suma" value={cfg.pointsPerStep} onChange={e => setCfg(c => ({ ...c, pointsPerStep: e.target.value.replace(/\D/g, '') }))} inputMode="numeric" className="w-20 rounded-lg border border-zinc-200 px-2 py-1.5 text-sm focus:outline-none focus:border-violet-400" />
                  <span>puntos.</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span>Cada</span>
                  <input aria-label="Puntos para canjear" value={cfg.redeemPoints} onChange={e => setCfg(c => ({ ...c, redeemPoints: e.target.value.replace(/\D/g, '') }))} inputMode="numeric" className="w-20 rounded-lg border border-zinc-200 px-2 py-1.5 text-sm focus:outline-none focus:border-violet-400" />
                  <span>puntos valen</span>
                  <span className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">$</span>
                    <input aria-label="Pesos de descuento" value={cfg.redeemValue} onChange={e => setCfg(c => ({ ...c, redeemValue: e.target.value.replace(/\D/g, '') }))} inputMode="numeric" className="w-24 rounded-lg border border-zinc-200 pl-6 pr-2 py-1.5 text-sm focus:outline-none focus:border-violet-400" />
                  </span>
                  <span>de descuento.</span>
                </div>
              </div>

              <div aria-live="polite" className={`mt-4 rounded-2xl border p-4 flex items-center gap-4 ${cfgComplete && back > 15 ? 'border-amber-300 bg-amber-50' : 'border-violet-200 bg-violet-50'}`}>
                <p className={`text-4xl font-extrabold tabular-nums shrink-0 ${cfgComplete && back > 15 ? 'text-amber-700' : 'text-violet-700'}`}>
                  {cfgComplete ? `${back.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%` : '—'}
                </p>
                <p className="text-xs text-zinc-600 leading-snug">
                  {cfgComplete ? (
                    <>
                      <b>le devolvés al cliente.</b> Si compra {fmtARS(examplePurchase)} suma {pts(examplePoints)}, que son {fmtARS(pesosAvailable(examplePoints, cfgRules))} de descuento.
                      {back > 15 && <span className="block mt-1 font-semibold text-amber-700">Es bastante: revisá que te cierre con tu ganancia.</span>}
                    </>
                  ) : 'Completá los cuatro números para ver cuánto le devolvés.'}
                </p>
              </div>

              <div className="flex items-center gap-3 mt-4">
                <button onClick={saveRules} disabled={cfgSaving || !available || !planOk} className="px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{ background: '#7C3AED' }}>
                  {cfgSaving ? 'Guardando…' : 'Guardar reglas'}
                </button>
                {cfgMsg && <span className="text-xs font-semibold text-emerald-600">✓ {cfgMsg}</span>}
              </div>
              {cfgError && <p className="text-xs text-red-500 mt-2">{cfgError}</p>}
            </div>
          )}

          {rules.enabled && (!till?.Box || showSettings) && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center gap-4">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(publicLink)}&color=0F172A&bgcolor=FFFFFF&qzone=2`}
                  alt="QR de puntos"
                  width={96}
                  height={96}
                  className="rounded-lg shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-bold text-zinc-900 leading-tight">QR de puntos</h3>
                  <p className="text-xs text-zinc-500 mt-1 leading-snug">
                    Opcional. Para el que tenga celular y quiera mirar su saldo.
                  </p>
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => setZoom(true)} className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors">
                      Ampliar QR
                    </button>
                    <button onClick={copyLink} className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors">
                      {copied ? '✓ Copiado' : 'Copiar link'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!till?.Box && movements.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <h3 className="font-bold text-zinc-900 mb-3">Últimos movimientos</h3>
              <ul className="divide-y divide-zinc-100">
                {movements.map(m => (
                  <li key={m.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="text-zinc-800 truncate">{m.loyalty_cards?.name ?? 'Cliente'}</p>
                      <p className="text-xs text-zinc-400">
                        {new Date(m.created_at).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        {m.amount < 0
                          ? ` · descuento de ${fmtARS(Number(m.discount_amount ?? 0))}`
                          : m.purchase_amount != null ? ` · compra de ${fmtARS(Number(m.purchase_amount))}` : ''}
                      </p>
                    </div>
                    <span className={`shrink-0 font-semibold tabular-nums ${m.amount < 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {m.amount < 0 ? '−' : '+'}{Math.abs(Number(m.amount)).toLocaleString('es-AR')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {till?.Products && (
        <div className="mt-8">
          <till.Products
            programId={selectedProgram} accessToken={accessToken} branchId={branchId} local={branchLabel ?? 'Principal'}
            isOwner={canConfigure} onSale={() => {}}
          />
        </div>
      )}
      {canConfigure && (
        <PointsExtras
          programId={selectedProgram} accessToken={accessToken}
          onDoubleChange={() => fetch(`/api/fidelizacion/points/settings?program_id=${selectedProgram}`, { headers: authHeaders })
            .then(r => r.json()).then(d => setDoubleToday(!!d.double_today)).catch(() => {})}
        />
      )}

      {/* QR ampliado */}
      {zoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          style={{ background: 'rgba(24,24,27,0.6)' }}
          onClick={e => { if (e.target === e.currentTarget) setZoom(false) }}
        >
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center">
            <h3 className="font-bold text-zinc-900 text-lg mb-4">QR de puntos</h3>
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent(publicLink)}&color=0F172A&bgcolor=FFFFFF&qzone=2`}
              alt="QR de puntos"
              className="w-full max-w-[300px] mx-auto rounded-xl"
            />
            <p className="text-[11px] text-zinc-400 mt-3 break-all">{publicLink}</p>
            <button onClick={() => setZoom(false)} className="mt-5 w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors">
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
