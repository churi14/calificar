'use client'

/**
 * Alta de un negocio de Calificar Puntos (minimercados, despensas, kioscos…): 3 pasos.
 * 1) nombre y WhatsApp  2) cuánto devolver (las reglas, con valores listos)  3) cuenta.
 * Rubro, color y logo se completan después desde el panel. Al final guarda la config en localStorage y
 * /fidelizacion/onboarding/complete crea el negocio con type 'points'.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient as createSupabaseClient } from '@/lib/supabase/client'
import { cashbackPercent, earnedPoints, pesosAvailable, type PointsRules } from '@/lib/points'

const TOTAL_STEPS = 3

/** Cada compra de $1.000 suma 10 puntos; lo que cambia es cuánto valen 100 puntos */
const PRESETS = [
  { id: 'p3', label: 'Suave', pct: '3%', redeemValue: 300, note: 'Cuida tu margen' },
  { id: 'p5', label: 'Equilibrado', pct: '5%', redeemValue: 500, note: 'El más elegido', recommended: true },
  { id: 'p10', label: 'Generoso', pct: '10%', redeemValue: 1000, note: 'Para fidelizar fuerte' },
]

const peso = (n: number) => `$${Math.round(n).toLocaleString('es-AR')}`
const toInt = (v: string) => Math.max(0, Math.floor(Number(v.replace(/\D/g, '')) || 0))

export default function OnboardingPuntosPage() {
  const supabase = createSupabaseClient()
  const [step, setStep] = useState(0)
  const [businessName, setBusinessName] = useState('')
  const [phone, setPhone] = useState('')
  const [preset, setPreset] = useState('p5')
  const [custom, setCustom] = useState(false)
  const [spendStep, setSpendStep] = useState('1000')
  const [pointsPerStep, setPointsPerStep] = useState('10')
  const [redeemPoints, setRedeemPoints] = useState('100')
  const [redeemValue, setRedeemValue] = useState('500')

  const [email, setEmail] = useState('')
  const [showEmail, setShowEmail] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [otp, setOtp] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')

  const phoneDigits = phone.replace(/\D/g, '')
  const phoneOk = phoneDigits.length >= 8 && phoneDigits.length <= 15

  const rules: PointsRules = {
    enabled: true,
    spendStep: toInt(spendStep) || 1000,
    pointsPerStep: toInt(pointsPerStep) || 10,
    redeemPoints: toInt(redeemPoints) || 100,
    redeemValue: toInt(redeemValue) || 500,
  }
  const rulesOk = toInt(spendStep) > 0 && toInt(pointsPerStep) > 0 && toInt(redeemPoints) > 0 && toInt(redeemValue) > 0
  const cashback = cashbackPercent(rules)
  const exampleSpend = rules.spendStep * 20
  const exampleEarned = earnedPoints(exampleSpend, rules)
  const exampleDiscount = pesosAvailable(exampleEarned, rules)

  function choosePreset(p: (typeof PRESETS)[number]) {
    setPreset(p.id); setCustom(false)
    setSpendStep('1000'); setPointsPerStep('10'); setRedeemPoints('100'); setRedeemValue(String(p.redeemValue))
  }

  // Si ya tiene un negocio, va directo al panel
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return
      const res = await fetch('/api/fidelizacion/my-programs', { headers: { Authorization: `Bearer ${data.session.access_token}` } })
      if (res.ok) {
        const d = await res.json()
        if (d.programs?.length > 0) window.location.replace('/negocio/fidelizacion')
      }
    }).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function saveConfig() {
    try {
      localStorage.setItem('cal_onboarding', JSON.stringify({
        programType: 'points',
        businessType: 'otro', businessName: businessName.trim(), primaryColor: '#7C3AED', phone: phoneDigits,
        points: { spendStep: rules.spendStep, pointsPerStep: rules.pointsPerStep, redeemPoints: rules.redeemPoints, redeemValue: rules.redeemValue },
      }))
    } catch {}
  }

  const redirectTo = () => `${window.location.origin}/fidelizacion/onboarding/complete`

  async function handleGoogle() {
    setAuthLoading(true); setAuthError(''); saveConfig()
    await supabase.auth.signOut()
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } })
    if (error) { setAuthError(error.message); setAuthLoading(false) }
  }

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setAuthLoading(true); setAuthError(''); saveConfig()
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo() } })
    setAuthLoading(false)
    if (error) setAuthError(error.message); else setEmailSent(true)
  }

  async function handleCode(e: React.FormEvent) {
    e.preventDefault()
    setAuthError(''); setAuthLoading(true)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: otp.trim(), type: 'email' })
    if (error) { setAuthLoading(false); setAuthError('El código no es válido o venció. Pedí uno nuevo.'); return }
    window.location.href = '/fidelizacion/onboarding/complete'
  }

  const next = () => setStep(s => Math.min(TOTAL_STEPS - 1, s + 1))
  const back = () => setStep(s => Math.max(0, s - 1))

  const btn = 'w-full text-white font-bold py-4 rounded-2xl text-sm transition-all disabled:opacity-40 active:scale-[0.98] bg-violet-600'
  const input = 'w-full border-2 border-zinc-200 focus:border-violet-500 rounded-2xl px-4 py-3.5 text-sm font-semibold focus:outline-none bg-white'
  const small = 'border-2 border-zinc-200 focus:border-violet-400 rounded-xl px-2 py-1.5 text-center font-bold focus:outline-none'

  return (
    <main className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(180deg, #DDF5EB 0%, #FFFFFF 100%)' }}>
      <header className="flex items-center justify-between px-5 pt-5 pb-2">
        {step > 0 ? (
          <button onClick={back} className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-600 bg-white/60 hover:bg-white">←</button>
        ) : <div className="w-9" />}
        <Link href="/#puntos" className="text-xl font-extrabold text-zinc-900 tracking-tight">calificar <span className="text-violet-600">puntos</span></Link>
        <p className="text-xs text-zinc-400 font-medium">PASO {step + 1} DE {TOTAL_STEPS}</p>
      </header>
      <div className="px-5 pt-1 pb-5 flex gap-1">
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <div key={i} className="h-1.5 flex-1 rounded-full transition-all duration-500" style={{ background: i <= step ? '#7C3AED' : '#E4E4E7' }} />
        ))}
      </div>

      <div className="flex-1 px-5 pb-12">
        <div className="max-w-sm mx-auto">

          {step === 0 && (
            <>
              <h1 className="text-3xl font-extrabold text-zinc-900 leading-tight mb-1">Armemos tu programa de puntos</h1>
              <p className="text-zinc-500 text-sm mb-4">Tus clientes suman puntos con cada compra y los usan como descuento.</p>
              <div className="flex gap-3 text-xs text-zinc-500 mb-6">
                <span><span className="text-violet-600">✓</span> 14 días gratis</span>
                <span><span className="text-violet-600">✓</span> sin tarjeta</span>
              </div>
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1">Nombre del negocio</label>
              <input type="text" value={businessName} onChange={e => setBusinessName(e.target.value)} placeholder="Ej: Minimercado Don Pepe" className={`${input} mt-1 mb-5`} autoFocus />
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1">Tu número de WhatsApp</label>
              <input type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Ej: 11 2345 6789" className={`${input} mt-1 mb-1`} />
              <p className="text-[11px] text-zinc-400 px-1 mb-6">Con código de área, sin el 0 ni el 15.</p>
              <button disabled={!businessName.trim() || !phoneOk} onClick={next} className={btn}>Continuar →</button>
            </>
          )}

          {step === 1 && (
            <>
              <h1 className="text-3xl font-extrabold text-zinc-900 leading-tight mb-1">¿Cuánto querés devolver?</h1>
              <p className="text-zinc-500 text-sm mb-5">Es el descuento que tus clientes ganan sobre lo que gastan. Lo cambiás cuando quieras.</p>

              <div className="flex flex-col gap-2 mb-4">
                {PRESETS.map(p => {
                  const on = !custom && preset === p.id
                  return (
                    <button key={p.id} onClick={() => choosePreset(p)}
                      className="w-full bg-white rounded-2xl p-4 border-2 text-left flex items-center gap-3 transition-all active:scale-[0.99]"
                      style={{ borderColor: on ? '#7C3AED' : '#E4E4E7' }}>
                      <span className="w-14 text-center text-xl font-extrabold" style={{ color: on ? '#7C3AED' : '#52525B' }}>{p.pct}</span>
                      <span className="flex-1">
                        <span className="block text-sm font-bold text-zinc-900">
                          {p.label}
                          {p.recommended && <span className="ml-2 text-[9px] font-bold text-white bg-violet-600 px-2 py-0.5 rounded-full align-middle">RECOMENDADO</span>}
                        </span>
                        <span className="block text-xs text-zinc-500">{p.note}</span>
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="rounded-2xl p-4 mb-4" style={{ background: 'linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%)' }}>
                <p className="text-xs font-bold uppercase tracking-wider text-violet-700 mb-1">Un ejemplo</p>
                {rulesOk ? (
                  <p className="text-sm text-zinc-700">
                    Un cliente que compra <strong>{peso(exampleSpend)}</strong> suma <strong>{exampleEarned} puntos</strong> y tiene <strong>{peso(exampleDiscount)}</strong> de descuento para su próxima compra
                    {custom && <> (devolvés ~{cashback.toFixed(cashback < 10 ? 1 : 0).replace('.0', '')}%)</>}.
                  </p>
                ) : <p className="text-sm text-zinc-500">Completá los cuatro números.</p>}
              </div>

              {!custom ? (
                <button onClick={() => setCustom(true)} className="w-full mb-5 py-3 rounded-2xl border-2 border-violet-300 bg-white text-sm font-bold text-violet-700 hover:bg-violet-50 hover:border-violet-500 transition-colors active:scale-[0.98]">
                  ✏️ Definir yo los números
                </button>
              ) : (
                <div className="bg-white rounded-2xl border border-zinc-200 p-4 mb-5 space-y-3 text-sm font-semibold text-zinc-700">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span>Cada $</span>
                    <input inputMode="numeric" value={spendStep} onChange={e => setSpendStep(e.target.value.replace(/\D/g, ''))} className={`w-24 ${small}`} />
                    <span>suma</span>
                    <input inputMode="numeric" value={pointsPerStep} onChange={e => setPointsPerStep(e.target.value.replace(/\D/g, ''))} className={`w-16 ${small}`} />
                    <span>puntos</span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span>Cada</span>
                    <input inputMode="numeric" value={redeemPoints} onChange={e => setRedeemPoints(e.target.value.replace(/\D/g, ''))} className={`w-20 ${small}`} />
                    <span>puntos valen $</span>
                    <input inputMode="numeric" value={redeemValue} onChange={e => setRedeemValue(e.target.value.replace(/\D/g, ''))} className={`w-24 ${small}`} />
                  </div>
                </div>
              )}

              <p className="text-[11px] text-zinc-400 mb-4 text-center">Sin tope ni vencimiento. El cliente elige cuánto usar en cada compra.</p>
              <button disabled={!rulesOk} onClick={next} className={btn}>Continuar →</button>
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="text-3xl font-extrabold text-zinc-900 leading-tight mb-2">{businessName} está listo para despegar.</h1>
              <p className="text-zinc-500 text-sm mb-5">Iniciá sesión para guardar todo — <strong className="text-zinc-700">un solo toque</strong>. El rubro, el color y el logo los ajustás después desde el panel.</p>
              <div className="bg-white rounded-2xl border border-zinc-200 p-4 mb-5 text-sm">
                {[
                  ['🪙', 'CÓMO SUMA', `Cada ${peso(rules.spendStep)} suma ${rules.pointsPerStep} puntos`],
                  ['🎁', 'DESCUENTO', `Cada ${rules.redeemPoints} puntos valen ${peso(rules.redeemValue)}`],
                  ['🚀', 'PLAN', 'Gratis por 14 días, sin tarjeta'],
                ].map(([icon, label, value]) => (
                  <div key={label} className="flex items-start gap-3 py-2.5 border-b border-zinc-100 last:border-0">
                    <span className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center flex-shrink-0">{icon}</span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">{label}</p>
                      <p className="font-semibold text-zinc-800">{value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {!emailSent ? (
                <>
                  <button onClick={handleGoogle} disabled={authLoading}
                    className="w-full bg-white border-2 border-zinc-200 rounded-2xl py-3.5 font-semibold text-zinc-800 hover:border-zinc-300 mb-3 disabled:opacity-60">
                    {authLoading ? 'Redirigiendo...' : 'Continuar con Google'}
                  </button>
                  {!showEmail ? (
                    <button onClick={() => setShowEmail(true)} className="w-full bg-zinc-900 text-white font-bold text-sm py-4 rounded-2xl hover:bg-zinc-800">✉️ Continuar con mi correo</button>
                  ) : (
                    <form onSubmit={handleEmail} className="flex flex-col gap-3">
                      <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@email.com" className={input} autoFocus required />
                      <button type="submit" disabled={authLoading || !email.trim()} className={btn}>{authLoading ? 'Enviando...' : 'Enviarme link de acceso →'}</button>
                    </form>
                  )}
                  {authError && <p className="text-red-500 text-xs text-center mt-2">{authError}</p>}
                </>
              ) : (
                <div className="text-center py-4">
                  <div className="text-5xl mb-3">📩</div>
                  <h3 className="text-lg font-extrabold text-zinc-900 mb-1">Revisá tu email</h3>
                  <p className="text-zinc-500 text-sm">Te mandamos un link a <strong className="text-zinc-700">{email}</strong>. Hacé clic y tu programa se activa solo.</p>
                  <form onSubmit={handleCode} className="mt-5 flex flex-col gap-2">
                    <p className="text-xs text-zinc-500">¿Abriste el mail en otro navegador? Escribí acá el código:</p>
                    <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="12345678"
                      className="w-full border-2 border-zinc-200 focus:border-violet-400 rounded-2xl px-4 py-3 text-center text-lg font-bold tracking-widest focus:outline-none bg-white" />
                    <button type="submit" disabled={authLoading || otp.length < 6} className="w-full bg-zinc-900 text-white font-bold text-sm py-3 rounded-2xl disabled:opacity-40">{authLoading ? 'Verificando...' : 'Entrar con el código'}</button>
                    {authError && <p className="text-red-500 text-xs">{authError}</p>}
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  )
}
