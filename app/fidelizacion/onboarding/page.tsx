'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { createClient as createSupabaseClient } from '@/lib/supabase/client'

// ─── Tracking ─────────────────────────────────────────────────────────────────
// El prefijo v2 separa en el embudo este alta de la anterior de 12 pasos
const STEP_NAMES = ['v2_rubro', 'v2_premio', 'v2_negocio', 'v2_registro']

function getOrCreateSessionId(): string {
  try {
    let sid = localStorage.getItem('cal_ob_session')
    if (!sid) {
      sid = crypto.randomUUID()
      localStorage.setItem('cal_ob_session', sid)
    }
    return sid
  } catch {
    return 'unknown'
  }
}

function track(step: number, event: string, data?: Record<string, unknown>) {
  const session_id = getOrCreateSessionId()
  // Fire and forget — no await, no blocker
  fetch('/api/fidelizacion/onboarding/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id, step, step_name: STEP_NAMES[step], event, data }),
  }).catch(() => {})
}

// ─── Constants ────────────────────────────────────────────────────────────────
const TOTAL_STEPS = STEP_NAMES.length

const BUSINESS_TYPES = [
  { id: 'cafeteria',   label: 'Cafetería',          icon: '☕' },
  { id: 'restaurante', label: 'Restaurante',         icon: '🍽️' },
  { id: 'panaderia',   label: 'Panadería y postres', icon: '🥐' },
  { id: 'bar',         label: 'Bar y bebidas',       icon: '🍺' },
  { id: 'salon',       label: 'Salón y barbería',    icon: '✂️' },
  { id: 'belleza',     label: 'Belleza y spa',       icon: '💆' },
  { id: 'tienda',      label: 'Tienda y boutique',   icon: '🛍️' },
  { id: 'fitness',     label: 'Fitness y bienestar', icon: '🏋️' },
  { id: 'mascotas',    label: 'Mascotas',            icon: '🐾' },
  { id: 'delivery',    label: 'Delivery y dark kitchen', icon: '🛵' },
]

const FOOD_REWARDS = ['Bebida gratis', 'Postre gratis', 'Descuento 20%', '2×1', 'Regalo sorpresa']
const BEAUTY_REWARDS = ['Servicio gratis', 'Brushing de regalo', 'Descuento 20%', 'Producto de regalo', 'Regalo sorpresa']
const GENERIC_REWARDS = ['Producto gratis', 'Descuento 20%', '2×1', 'Regalo sorpresa']

function quickRewardsFor(type: string): string[] {
  if (type === 'salon' || type === 'belleza') return BEAUTY_REWARDS
  if (type === 'cafeteria' || type === 'restaurante' || type === 'panaderia' || type === 'bar' || type === 'delivery') return FOOD_REWARDS
  return GENERIC_REWARDS
}

const COLORS = [
  { id: 'violet', label: 'Violeta', hex: '#7C3AED' },
  { id: 'navy',   label: 'Noche',   hex: '#1E293B' },
  { id: 'rose',   label: 'Rosa',    hex: '#E11D48' },
  { id: 'teal',   label: 'Verde',   hex: '#0D9488' },
  { id: 'orange', label: 'Naranja', hex: '#EA580C' },
  { id: 'blue',   label: 'Azul',    hex: '#2563EB' },
]

const STEP_META: { chip: string; icon: string }[] = [
  { chip: 'SOBRE TU NEGOCIO', icon: '✦' },
  { chip: 'TU PREMIO',        icon: '🎁' },
  { chip: 'DALE TU NOMBRE',   icon: '✏️' },
  { chip: 'ÚLTIMO PASO',      icon: '✦' },
]

// ─── Progress Bar ─────────────────────────────────────────────────────────────
function ProgressBar({ step }: { step: number }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
        <div
          key={i}
          className="h-1.5 flex-1 rounded-full transition-all duration-500"
          style={{ background: i <= step ? '#7C3AED' : '#E4E4E7' }}
        />
      ))}
    </div>
  )
}

// ─── Hint Footer ──────────────────────────────────────────────────────────────
function Hint({ text = '👆 Tocá uno y seguimos' }: { text?: string }) {
  return (
    <p className="text-center text-xs text-zinc-400 mt-5 font-medium">{text}</p>
  )
}

// ─── Vista previa realista de la tarjeta ──────────────────────────────────────
function CardPreview({ name, color, goal, reward, icon }: { name: string; color: string; goal: number; reward: string; icon: string }) {
  const total = Math.min(Math.max(goal, 4), 12)
  const filled = Math.min(3, total - 1)
  const cols = total <= 8 ? 4 : 6
  return (
    <div
      className="rounded-3xl p-5 mb-5 shadow-xl transition-all duration-300 relative overflow-hidden"
      style={{ background: `linear-gradient(135deg, ${color} 0%, ${color}cc 100%)` }}
    >
      <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/10" />
      <div className="absolute -left-8 -bottom-12 w-32 h-32 rounded-full bg-black/10" />
      <div className="relative flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-2xl bg-white/95 flex items-center justify-center text-xl font-extrabold shadow-sm" style={{ color }}>
          {name ? name[0].toUpperCase() : icon}
        </div>
        <div className="min-w-0">
          <p className="text-white font-extrabold text-base leading-tight truncate">{name || 'Tu negocio'}</p>
          <p className="text-white/70 text-[10px] font-bold tracking-widest mt-0.5">TARJETA DE SELLOS</p>
        </div>
      </div>
      <div className="relative grid gap-2 mb-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }).map((_, i) => {
          const last = i === total - 1
          const done = i < filled
          return (
            <div
              key={i}
              className="aspect-square rounded-full flex items-center justify-center text-sm font-extrabold"
              style={{
                background: done ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.18)',
                color: done ? color : 'rgba(255,255,255,0.7)',
                border: done ? 'none' : '2px dashed rgba(255,255,255,0.45)',
              }}
            >
              {last ? '🎁' : done ? '✓' : i + 1}
            </div>
          )
        })}
      </div>
      <div className="relative flex items-center justify-between gap-3 bg-black/15 rounded-2xl px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="text-white/70 text-[10px] font-bold tracking-wider">{filled} DE {total} SELLOS</p>
          <p className="text-white text-xs font-bold truncate">Premio: {reward || 'Tu premio'}</p>
        </div>
        <div className="w-9 h-9 rounded-lg bg-white grid grid-cols-3 gap-[2px] p-1.5 flex-shrink-0">
          {[1,1,0,0,1,1,1,0,1].map((b, i) => <div key={i} className="rounded-[1px]" style={{ background: b ? '#18181b' : 'transparent' }} />)}
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function OnboardingPage() {
  const [step, setStep] = useState(0)
  const [animKey, setAnimKey] = useState(0)
  const [animDir, setAnimDir] = useState<'fwd' | 'back'>('fwd')

  // Borrador: si recarga la página (F5) vuelve al mismo paso con lo que ya cargó
  const [hydrated, setHydrated] = useState(false)
  const draftRestored = useRef(false)

  // Guardar plan elegido desde la landing (viene en el query param ?plan=starter)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const plan = params.get('plan')
      if (plan && ['starter', 'pro', 'ultimate'].includes(plan)) {
        localStorage.setItem('cal_chosen_plan', plan)
      }
      // Recuperar el borrador de una recarga
      try {
        const raw = localStorage.getItem('cal_onboarding_draft_v2')
        if (raw) {
          const d = JSON.parse(raw)
          if (typeof d.step === 'number' && d.step > 0 && d.step < TOTAL_STEPS) {
            draftRestored.current = true
            if (d.businessType) setBusinessType(d.businessType)
            if (d.stampsGoal) setStampsGoal(d.stampsGoal)
            if (typeof d.reward === 'string') setReward(d.reward)
            if (typeof d.businessName === 'string') setBusinessName(d.businessName)
            if (typeof d.phone === 'string') setPhone(d.phone)
            if (d.primaryColor) setPrimaryColor(d.primaryColor)
            setStep(d.step)
          }
        }
      } catch {}
      setHydrated(true)
      // Desde la página de salones: el rubro ya está elegido, se salta ese paso
      const tipo = params.get('tipo')
      if (!draftRestored.current && (tipo === 'salon' || tipo === 'belleza')) {
        setBusinessType(tipo)
        navigate(1)
      }
    } catch {}
  }, [])

  // Track step views (drop-off detection)
  useEffect(() => {
    track(step, 'step_view')
  }, [step])

  // Si el usuario ya tiene negocio activo, redirigir al panel
  useEffect(() => {
    const supabase = createSupabaseClient()
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return
      // Chequear los programas del usuario (solo activos)
      const res = await fetch('/api/fidelizacion/my-programs', {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      })
      if (res.ok) {
        const d = await res.json()
        if (d.programs && d.programs.length > 0) {
          window.location.replace('/negocio/fidelizacion')
        }
      }
    }).catch(() => {})
  }, [])

  // Form data
  const [businessType, setBusinessType] = useState('')
  const [stampsGoal, setStampsGoal] = useState(8)
  const [reward, setReward] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [phone, setPhone] = useState('')
  const phoneDigits = phone.replace(/\D/g, '')
  const phoneOk = phoneDigits.length >= 8 && phoneDigits.length <= 15
  const [primaryColor, setPrimaryColor] = useState('#7C3AED')

  // Auth
  const [email, setEmail] = useState('')
  const [showEmailForm, setShowEmailForm] = useState(false)
  const emailFormRef = useRef<HTMLDivElement>(null)
  const [emailSent, setEmailSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [resendMsg, setResendMsg] = useState('')

  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn(v => v - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem('cal_onboarding_draft_v2', JSON.stringify({
        step, businessType, stampsGoal, reward, businessName, phone, primaryColor,
      }))
    } catch {}
  }, [hydrated, step, businessType, stampsGoal, reward, businessName, phone, primaryColor])

  function navigate(next: number, dir: 'fwd' | 'back' = 'fwd') {
    setAnimDir(dir)
    setAnimKey(k => k + 1)
    setStep(next)
  }

  function goBack() {
    if (step > 0) navigate(step - 1, 'back')
  }

  function next() { navigate(step + 1) }

  function saveConfig() {
    try {
      localStorage.setItem('cal_onboarding', JSON.stringify({
        businessType, stampsGoal, reward, businessName, primaryColor,
        phone: phoneDigits,
      }))
    } catch {}
  }

  const supabase = createSupabaseClient()

  async function handleGoogle() {
    setAuthLoading(true)
    setAuthError('')
    track(3, 'auth_click', { method: 'google' })
    saveConfig()
    await supabase.auth.signOut()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/fidelizacion/onboarding/complete` },
    })
    if (error) { setAuthError(error.message); setAuthLoading(false) }
  }

  async function handleResend() {
    if (resendIn > 0) return
    setAuthError('')
    setResendMsg('')
    saveConfig()
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/fidelizacion/onboarding/complete` },
    })
    if (error) { setAuthError(error.message); return }
    setOtpCode('')
    setResendIn(30)
    setResendMsg('Te mandamos un código nuevo. Usá el último que te llegó.')
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault()
    setAuthError('')
    setAuthLoading(true)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: otpCode.trim(), type: 'email' })
    if (error) {
      setAuthLoading(false)
      setAuthError('El código no es válido o venció. Pedí uno nuevo.')
      return
    }
    window.location.href = '/fidelizacion/onboarding/complete'
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setAuthLoading(true)
    setAuthError('')
    track(3, 'auth_click', { method: 'email' })
    saveConfig()
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/fidelizacion/onboarding/complete` },
    })
    setAuthLoading(false)
    if (error) setAuthError(error.message)
    else { setEmailSent(true); setResendIn(30) }
  }

  const meta = STEP_META[step]

  return (
    <main className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(180deg, #F3EEFF 0%, #FFFFFF 100%)' }}>
      <style>{`
        @keyframes stepIn     { from { opacity:0; transform:translateX(28px); } to { opacity:1; transform:translateX(0); } }
        @keyframes stepInBack { from { opacity:0; transform:translateX(-28px);} to { opacity:1; transform:translateX(0); } }
        .anim-fwd  { animation: stepIn     0.28s cubic-bezier(0.22,1,0.36,1) forwards; }
        .anim-back { animation: stepInBack 0.28s cubic-bezier(0.22,1,0.36,1) forwards; }
      `}</style>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-5 pt-5 pb-2">
        {step > 0 ? (
          <button
            onClick={goBack}
            className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-600 hover:bg-white/70 transition-colors"
            style={{ background: 'rgba(255,255,255,0.45)' }}
          >
            ←
          </button>
        ) : <div className="w-9" />}

        <Link href="/" className="text-xl font-extrabold text-zinc-900 tracking-tight">calificar</Link>

        <div className="text-right">
          <p className="text-xs text-zinc-400 font-medium">PASO {step + 1} DE {TOTAL_STEPS}</p>
        </div>
      </header>

      {/* ── Progress ───────────────────────────────────────────────────────── */}
      <div className="px-5 pt-1 pb-4">
        <ProgressBar step={step} />
      </div>

      {/* ── Step Content ───────────────────────────────────────────────────── */}
      <div
        key={animKey}
        className={`flex-1 px-5 pb-12 ${animDir === 'fwd' ? 'anim-fwd' : 'anim-back'}`}
      >
        <div className="max-w-sm mx-auto">

          {/* ── STEP 0: Tipo de negocio ────────────────────────────────────── */}
          {step === 0 && (
            <>
              <Chip meta={meta} />
              <h1 className="text-3xl font-extrabold text-zinc-900 leading-tight mb-1">¿Qué tipo de negocio tenés?</h1>
              <p className="text-zinc-500 text-sm mb-4">Armamos tu tarjeta a medida — sellos, recompensas y todo.</p>
              <div className="flex gap-3 text-xs text-zinc-500 mb-5">
                <span className="flex items-center gap-1"><span style={{ color: '#7C3AED' }}>✓</span> 14 días gratis</span>
                <span className="flex items-center gap-1"><span style={{ color: '#7C3AED' }}>✓</span> sin tarjeta</span>
              </div>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {BUSINESS_TYPES.map(t => (
                  <button
                    key={t.id}
                    onClick={() => { setBusinessType(t.id); track(0, 'select', { value: t.id }); next() }}
                    className="bg-white rounded-2xl p-3.5 flex flex-col items-center gap-2 text-center border-2 transition-all duration-150 hover:shadow-sm active:scale-95"
                    style={{ borderColor: businessType === t.id ? '#7C3AED' : '#E4E4E7' }}
                  >
                    <span className="text-2xl">{t.icon}</span>
                    <span className="text-xs font-semibold text-zinc-700 leading-tight">{t.label}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => { setBusinessType('otro'); track(0, 'select', { value: 'otro' }); next() }}
                className="w-full bg-white border-2 border-dashed border-zinc-300 rounded-2xl p-3 flex items-center gap-3 text-left hover:border-violet-400 transition-colors"
              >
                <span className="w-9 h-9 rounded-xl bg-zinc-100 flex items-center justify-center text-lg flex-shrink-0">🔗</span>
                <div>
                  <p className="text-sm font-semibold text-zinc-800">Otro tipo de negocio</p>
                  <p className="text-xs" style={{ color: '#7C3AED' }}>Tu negocio también tiene clientes frecuentes</p>
                </div>
              </button>
              <Hint />
            </>
          )}

          {/* ── STEP 1: Sellos y premio ───────────────────────────────────── */}
          {step === 1 && (
            <>
              <Chip meta={meta} />
              <h1 className="text-3xl font-extrabold text-zinc-900 leading-tight mb-2">¿Qué premio das?</h1>
              <p className="text-zinc-500 text-sm mb-5">Elegí cuántos sellos hay que juntar y qué se llevan.</p>

              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1 mb-2">Cantidad de sellos</p>
              <div className="flex items-center justify-center gap-6 mb-2">
                <button
                  type="button"
                  aria-label="Un sello menos"
                  onClick={() => setStampsGoal(g => Math.max(4, g - 1))}
                  className="w-12 h-12 rounded-full bg-white border-2 border-zinc-200 text-xl font-bold text-zinc-600 hover:border-violet-400 active:scale-95"
                >−</button>
                <span className="text-4xl font-extrabold text-zinc-900 w-16 text-center tabular-nums">{stampsGoal}</span>
                <button
                  type="button"
                  aria-label="Un sello más"
                  onClick={() => setStampsGoal(g => Math.min(12, g + 1))}
                  className="w-12 h-12 rounded-full bg-white border-2 border-zinc-200 text-xl font-bold text-zinc-600 hover:border-violet-400 active:scale-95"
                >+</button>
              </div>
              <p className="text-center text-xs text-zinc-400 mb-5">Lo más usado son 8.</p>

              <label htmlFor="reward" className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1">El premio</label>
              <input
                id="reward"
                type="text"
                value={reward}
                onChange={e => setReward(e.target.value)}
                placeholder="ej. Café gratis"
                className="w-full mt-1 mb-3 border-2 border-zinc-200 focus:border-violet-500 rounded-2xl px-4 py-3.5 text-sm font-semibold focus:outline-none bg-white"
              />
              <div className="flex flex-wrap gap-2 mb-6">
                {quickRewardsFor(businessType).map(r => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReward(r)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-all"
                    style={{
                      borderColor: reward === r ? '#7C3AED' : '#E4E4E7',
                      background: reward === r ? '#EDE9FE' : 'white',
                      color: reward === r ? '#7C3AED' : '#52525B',
                    }}
                  >{r}</button>
                ))}
              </div>

              <button
                disabled={!reward.trim()}
                onClick={() => { track(1, 'step_complete', { stamps_goal: stampsGoal, reward }); next() }}
                className="w-full bg-violet-600 text-white font-bold py-4 rounded-2xl text-sm disabled:opacity-40 active:scale-[0.98]"
              >Continuar →</button>
            </>
          )}

          {/* ── STEP 2: Nombre, WhatsApp y color ──────────────────────────── */}
          {step === 2 && (
            <>
              <Chip meta={meta} />
              <h1 className="text-3xl font-extrabold text-zinc-900 leading-tight mb-2">¿Cómo se llama tu negocio?</h1>
              <p className="text-zinc-500 text-sm mb-5">Es lo que van a ver tus clientes en su tarjeta.</p>

              <label htmlFor="biz" className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1">Nombre del negocio</label>
              <input
                id="biz"
                type="text"
                value={businessName}
                onChange={e => setBusinessName(e.target.value)}
                placeholder="Ej: La Esquina Café"
                className="w-full mt-1 mb-4 border-2 border-zinc-200 focus:border-violet-500 rounded-2xl px-4 py-3.5 text-sm font-semibold focus:outline-none bg-white"
              />

              <label htmlFor="wa" className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1">Tu número de WhatsApp</label>
              <input
                id="wa"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="Ej: 11 2345 6789"
                className="w-full mt-1 mb-1 border-2 border-zinc-200 focus:border-violet-400 rounded-2xl px-4 py-3.5 text-sm font-semibold focus:outline-none bg-white"
              />
              <p className="text-[11px] text-zinc-400 px-1 mb-4">Con código de área, sin el 0 ni el 15.</p>

              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1 mb-2">Color de la tarjeta</p>
              <div className="flex gap-3 mb-5">
                {COLORS.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    aria-pressed={primaryColor === c.hex}
                    onClick={() => { setPrimaryColor(c.hex); track(2, 'select', { color: c.id, hex: c.hex }) }}
                    className="w-10 h-10 rounded-full border-2 border-white"
                    style={{ background: c.hex, boxShadow: primaryColor === c.hex ? `0 0 0 3px ${c.hex}` : 'none' }}
                  />
                ))}
              </div>

              <CardPreview name={businessName} color={primaryColor} goal={stampsGoal} reward={reward} icon={BUSINESS_TYPES.find(t => t.id === businessType)?.icon ?? '⭐'} />

              <button
                disabled={!businessName.trim() || !phoneOk}
                onClick={next}
                className="w-full text-white font-bold py-4 rounded-2xl text-sm disabled:opacity-40 active:scale-[0.98]"
                style={{ background: primaryColor }}
              >Continuar →</button>
            </>
          )}

          {/* ── STEP 3: Cuenta ────────────────────────────────────────────── */}
          {step === 3 && (
            <>
              <Chip meta={meta} />
              <h1 className="text-3xl font-extrabold text-zinc-900 leading-tight mb-2">
                {businessName} está listo para despegar.
              </h1>
              <p className="text-zinc-500 text-sm mb-5">
                Iniciá sesión para guardar todo —{' '}
                <strong className="text-zinc-700">un solo toque</strong>. Tu programa te espera al otro lado.
              </p>

              {/* Summary card */}
              <div className="bg-white rounded-2xl border border-zinc-200 p-4 mb-5">
                <div className="flex justify-between items-center mb-3 pb-3 border-b border-zinc-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">TU CONFIGURACIÓN</span>
                  <span className="text-xs font-bold flex items-center gap-1" style={{ color: primaryColor }}>✓ LISTO</span>
                </div>
                {[
                  { icon: '🏪', label: 'NEGOCIO',          value: businessName },
                  { icon: '🎯', label: 'TIPO DE PROGRAMA',  value: `Sellos · se llena con ${stampsGoal}` },
                  { icon: '🎁', label: 'QUÉ RECIBEN',       value: reward },
                  { icon: '🚀', label: 'PLAN',              value: 'Gratis por 14 días, sin tarjeta' },
                ].map(row => (
                  <div key={row.label} className="flex items-start gap-3 py-2.5 border-b border-zinc-100 last:border-0">
                    <span className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center text-sm flex-shrink-0">{row.icon}</span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">{row.label}</p>
                      <p className="text-sm font-semibold text-zinc-800">{row.value}</p>
                    </div>
                  </div>
                ))}
                <p className="text-xs text-zinc-400 mt-2 text-center">✏️ No te preocupes, todo se puede cambiar después.</p>
              </div>

              {!emailSent ? (
                <>
                  <button
                    onClick={handleGoogle}
                    disabled={authLoading}
                    className="w-full bg-white border-2 border-zinc-200 rounded-2xl py-3.5 flex items-center justify-center gap-3 font-semibold text-zinc-800 hover:border-zinc-300 transition-colors mb-3 disabled:opacity-60"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    {authLoading ? 'Redirigiendo...' : 'Continuar con Google'}
                  </button>

                  {!showEmailForm ? (
                    <button
                      onClick={() => {
                        setShowEmailForm(true)
                        setTimeout(() => emailFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
                      }}
                      className="w-full flex items-center justify-center gap-2 bg-zinc-900 text-white font-bold text-sm py-4 rounded-2xl hover:bg-zinc-800 active:scale-[0.98] transition-all"
                    >
                      ✉️ Continuar con mi correo
                    </button>
                  ) : (
                    <div ref={emailFormRef}>
                      <form onSubmit={handleMagicLink} className="flex flex-col gap-3">
                        <input
                          type="email"
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          placeholder="tu@email.com"
                          className="w-full border-2 border-zinc-200 focus:border-violet-500 rounded-2xl px-4 py-3.5 text-sm focus:outline-none transition-colors bg-white"
                          autoFocus
                          required
                        />
                        <button
                          type="submit"
                          disabled={authLoading || !email.trim()}
                          className="w-full text-white font-bold py-3.5 rounded-2xl text-sm disabled:opacity-40 transition-all active:scale-[0.98]"
                          style={{ background: primaryColor }}
                        >
                          {authLoading ? 'Enviando...' : 'Enviarme link de acceso →'}
                        </button>
                        <p className="text-xs text-zinc-400 text-center -mt-1">
                          Funciona con Gmail, Outlook, Hotmail y cualquier correo
                        </p>
                      </form>
                    </div>
                  )}

                  {authError && <p className="text-red-500 text-xs text-center mt-2">{authError}</p>}
                </>
              ) : (
                <div className="text-center py-6">
                  <div className="text-5xl mb-3">📩</div>
                  <h3 className="text-lg font-extrabold text-zinc-900 mb-1">Revisá tu email</h3>
                  <p className="text-zinc-500 text-sm">
                    Te mandamos un link a <strong className="text-zinc-700">{email}</strong>. Hacé click y tu programa se activa solo.
                  </p>
                  <p className="text-xs text-zinc-400 mt-2">
                    ¿No lo ves? Revisá la carpeta de spam o correo no deseado.
                  </p>
                  <form onSubmit={handleVerifyCode} className="mt-5 flex flex-col gap-2">
                    <p className="text-xs text-zinc-500">¿Abriste el mail en otro navegador? Escribí acá el código que viene en el correo:</p>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      value={otpCode}
                      onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="12345678"
                      className="w-full border-2 border-zinc-200 focus:border-violet-400 rounded-2xl px-4 py-3 text-center text-lg font-bold tracking-widest focus:outline-none bg-white"
                    />
                    <button
                      type="submit"
                      disabled={authLoading || otpCode.length < 6}
                      className="w-full bg-zinc-900 text-white font-bold text-sm py-3 rounded-2xl disabled:opacity-40"
                    >{authLoading ? 'Verificando...' : 'Entrar con el código'}</button>
                    {authError && <p className="text-red-500 text-xs">{authError}</p>}
                    {resendMsg && <p className="text-emerald-600 text-xs">{resendMsg}</p>}
                  </form>
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resendIn > 0}
                    className="mt-3 text-sm font-semibold text-violet-600 disabled:text-zinc-400"
                  >{resendIn > 0 ? `Reenviar código en ${resendIn}s` : 'Reenviar código'}</button>
                  <button
                    onClick={() => { setEmailSent(false); setEmail(''); setOtpCode('') }}
                    className="mt-4 text-xs text-zinc-400 hover:text-zinc-600 transition-colors"
                  >Usar otro email</button>
                </div>
              )}
            </>
          )}

        </div>
      </div>
    </main>
  )
}

// ─── Chip Helper ──────────────────────────────────────────────────────────────
function Chip({ meta }: { meta: { chip: string; icon: string } }) {
  return (
    <div className="inline-flex items-center gap-1.5 bg-violet-100 text-violet-700 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wide">
      <span>{meta.icon}</span> {meta.chip}
    </div>
  )
}
