'use client'

/**
 * /puntos/[programId] — lo que abre el cliente con el QR de puntos del local.
 * Pone su DNI y ve cuánto descuento lleva acumulado; si no está registrado, se registra acá mismo.
 */
import React, { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { cleanDni, isValidDni, pesosAvailable, earnedPoints, type PointsRules } from '@/lib/points'

type Program = { rules: PointsRules; business_name: string; color: string; logo_url: string | null }
type Balance = { first_name: string; points: number; available_pesos: number; justRegistered?: boolean }

const fmt = (n: number) => `$${Math.round(n).toLocaleString('es-AR')}`
const pts = (n: number) => `${Math.round(n).toLocaleString('es-AR')} ${Math.round(n) === 1 ? 'punto' : 'puntos'}`
const inputCls = 'w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-base text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 transition'
const labelCls = 'block text-xs font-semibold text-zinc-600 mb-1.5'
const DNI_KEY = 'cal_points_dni'

export default function PuntosPage() {
  const params = useParams()
  const programId = params.programId as string

  const [program, setProgram] = useState<Program | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [dni, setDni] = useState('')
  const [loading, setLoading] = useState(false)
  const [balance, setBalance] = useState<Balance | null>(null)
  const [showRegister, setShowRegister] = useState(false)
  const [reg, setReg] = useState({ first: '', last: '', phone: '', birth: '' })
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`/api/fidelizacion/points/public?program_id=${programId}`)
      .then(async r => {
        const d = await r.json().catch(() => ({}))
        if (!r.ok || !d.program) { setUnavailable(true); return }
        setProgram(d.program)
        // Si ya consultó desde este celular, se le muestra el saldo directo
        try {
          const saved = localStorage.getItem(`${DNI_KEY}_${programId}`)
          if (saved && isValidDni(saved)) { setDni(saved); lookup(saved) }
        } catch { /* sin almacenamiento: sigue con el formulario */ }
      })
      .catch(() => setUnavailable(true))
  }, [programId]) // eslint-disable-line react-hooks/exhaustive-deps

  function remember(value: string) {
    try { localStorage.setItem(`${DNI_KEY}_${programId}`, value) } catch { /* no pasa nada */ }
  }

  async function lookup(value: string) {
    const clean = cleanDni(value)
    setError(''); setShowRegister(false)
    if (!isValidDni(clean)) { setError('El DNI tiene que tener 7 u 8 números.'); return }
    setLoading(true)
    try {
      const r = await fetch(`/api/fidelizacion/points/public?program_id=${programId}&dni=${clean}`)
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setError(d.error ?? 'No se pudo consultar. Probá de nuevo.'); return }
      if (d.found) {
        setBalance({ first_name: d.first_name, points: d.points, available_pesos: d.available_pesos })
        remember(clean)
      } else {
        setBalance(null)
        setShowRegister(true)
      }
    } catch {
      setError('No se pudo consultar. Revisá tu conexión.')
    } finally {
      setLoading(false)
    }
  }

  async function register(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setLoading(true)
    try {
      const clean = cleanDni(dni)
      const r = await fetch('/api/fidelizacion/points/public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          program_id: programId, first_name: reg.first, last_name: reg.last,
          dni: clean, phone: reg.phone, birth_date: reg.birth || undefined,
        }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setError(d.error ?? 'No se pudo registrar. Probá de nuevo.'); return }
      setBalance({ first_name: d.first_name, points: d.points, available_pesos: d.available_pesos, justRegistered: !d.already })
      setShowRegister(false)
      remember(clean)
    } catch {
      setError('No se pudo registrar. Revisá tu conexión.')
    } finally {
      setLoading(false)
    }
  }

  function changeDni() {
    try { localStorage.removeItem(`${DNI_KEY}_${programId}`) } catch { /* no pasa nada */ }
    setBalance(null); setDni(''); setShowRegister(false); setError('')
  }

  if (unavailable) {
    return (
      <main className="min-h-screen bg-zinc-50 flex items-center justify-center px-6 text-center">
        <div>
          <p className="text-lg font-bold text-zinc-900">Este negocio no tiene puntos por compra activos</p>
          <p className="text-sm text-zinc-500 mt-1">Consultá en el local.</p>
        </div>
      </main>
    )
  }
  if (!program) {
    return (
      <main className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-zinc-200 border-t-zinc-500 rounded-full animate-spin" />
      </main>
    )
  }

  const { rules, color } = program
  const nextStepPoints = earnedPoints(rules.spendStep, rules)

  return (
    <main className="min-h-screen bg-zinc-50 px-5 py-10">
      <div className="max-w-sm mx-auto">
        <div className="text-center mb-6">
          {program.logo_url ? (
            <img src={program.logo_url} alt={program.business_name} className="w-16 h-16 rounded-2xl object-cover mx-auto mb-3" />
          ) : (
            <div className="w-16 h-16 rounded-2xl mx-auto mb-3 flex items-center justify-center text-white text-2xl font-extrabold" style={{ background: color }}>
              {program.business_name.charAt(0).toUpperCase()}
            </div>
          )}
          <h1 className="text-2xl font-extrabold text-zinc-900 tracking-tight">{program.business_name}</h1>
          <p className="text-sm text-zinc-500 mt-1">Sumá puntos con cada compra</p>
        </div>

        {balance ? (
          <div className="rounded-3xl p-6 text-center text-white shadow-lg" style={{ background: color }}>
            <p className="text-sm opacity-90">
              {balance.justRegistered ? `¡Listo, ${balance.first_name}! Ya estás registrado.` : `Hola, ${balance.first_name}`}
            </p>
            <p className="text-xs uppercase tracking-widest opacity-80 mt-4">Tenés acumulado</p>
            <p className="text-5xl font-extrabold tabular-nums mt-1">{fmt(balance.available_pesos)}</p>
            <p className="text-sm opacity-90 mt-1">de descuento · {pts(balance.points)}</p>
            <p className="text-xs opacity-80 mt-5 leading-snug">
              Decí tu DNI en la caja para sumar puntos o para usar tu descuento en la compra.
            </p>
          </div>
        ) : (
          <div className="rounded-3xl bg-white border border-zinc-200 p-6">
            <form onSubmit={e => { e.preventDefault(); lookup(dni) }}>
              <label className={labelCls} htmlFor="dni">Tu DNI</label>
              <input
                id="dni"
                value={dni}
                onChange={e => { setDni(e.target.value.replace(/\D/g, '')); setShowRegister(false) }}
                inputMode="numeric"
                autoComplete="off"
                placeholder="Sin puntos ni espacios"
                className={`${inputCls} text-lg font-medium`}
              />
              {!showRegister && (
                <button type="submit" disabled={loading} className="mt-3 w-full py-3.5 rounded-xl text-base font-bold text-white disabled:opacity-60" style={{ background: color }}>
                  {loading ? 'Buscando…' : 'Ver mis puntos'}
                </button>
              )}
            </form>

            {showRegister && (
              <form onSubmit={register} className="mt-5 pt-5 border-t border-zinc-100">
                <p className="text-sm font-bold text-zinc-900">Todavía no estás registrado</p>
                <p className="text-xs text-zinc-500 mb-4">Completá tus datos y empezá a sumar.</p>
                <div className="space-y-3">
                  <div>
                    <label className={labelCls} htmlFor="first">Nombre</label>
                    <input id="first" required autoComplete="given-name" value={reg.first} onChange={e => setReg(r => ({ ...r, first: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="last">Apellido</label>
                    <input id="last" required autoComplete="family-name" value={reg.last} onChange={e => setReg(r => ({ ...r, last: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="phone">Celular</label>
                    <input id="phone" required type="tel" inputMode="tel" autoComplete="tel" value={reg.phone} onChange={e => setReg(r => ({ ...r, phone: e.target.value }))} placeholder="11 2345 6789" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="birth">Fecha de nacimiento (opcional)</label>
                    <input id="birth" type="date" autoComplete="bday" value={reg.birth} onChange={e => setReg(r => ({ ...r, birth: e.target.value }))} className={inputCls} />
                  </div>
                </div>
                <button type="submit" disabled={loading} className="mt-4 w-full py-3.5 rounded-xl text-base font-bold text-white disabled:opacity-60" style={{ background: color }}>
                  {loading ? 'Registrando…' : 'Registrarme'}
                </button>
              </form>
            )}
            {error && <p className="text-sm text-red-500 mt-3">{error}</p>}
          </div>
        )}

        <div className="mt-5 rounded-2xl bg-white border border-zinc-200 px-5 py-4 text-sm text-zinc-600 leading-relaxed">
          <p className="font-bold text-zinc-900 mb-1">Cómo funciona</p>
          <p>Cada {fmt(rules.spendStep)} que comprás sumás {pts(nextStepPoints)}.</p>
          <p>Cada {pts(rules.redeemPoints)} valen {fmt(pesosAvailable(rules.redeemPoints, rules))} de descuento en tu compra.</p>
          <p>Los puntos no vencen.</p>
        </div>

        {balance && (
          <button onClick={changeDni} className="mt-4 w-full text-center text-xs font-semibold text-zinc-500 underline">
            Consultar con otro DNI
          </button>
        )}

        <p className="text-center text-[11px] text-zinc-400 mt-8">
          Con tecnología de <a href="https://calificar.com.ar" className="underline">Calificar</a>
        </p>
      </div>
    </main>
  )
}
