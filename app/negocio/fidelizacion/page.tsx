'use client'

import React, { useEffect, useState } from 'react'
import { createClient as createSupabaseClient } from '@/lib/supabase/client'
import { Sun, Moon } from '@phosphor-icons/react'
import { maxLocales } from '@/lib/plans'
import { canUse } from '@/lib/plan-features'
import { canUseFor } from '@/lib/points-plans'
import { daysUntilBirthday } from '@/lib/birthdays'
import ViewClientesPuntos from '@/components/dashboard/views/ViewClientesPuntos'
import ViewCumplePuntos from '@/components/dashboard/views/ViewCumplePuntos'
import type { Audience } from '@/lib/audience-types'
import { planState, planDaysLeft } from '@/lib/plan-status'

// ── Componentes de UI ─────────────────────────────────────────────────────────
import Sidebar        from '@/components/dashboard/Sidebar'
import WhatsNewPopup  from '@/components/dashboard/ui/WhatsNewPopup'
import { APP_VERSION } from '@/lib/changelog'
import StampModal     from '@/components/dashboard/ui/StampModal'
import ScanModal      from '@/components/dashboard/ui/ScanModal'
import NewBranchModal from '@/components/dashboard/ui/NewBranchModal'
import RenameBranchModal from '@/components/dashboard/ui/RenameBranchModal'

// ── Vistas ────────────────────────────────────────────────────────────────────
import ViewHoy              from '@/components/dashboard/views/ViewHoy'
import ViewSelloRapido      from '@/components/dashboard/views/ViewSelloRapido'
import ViewDelivery         from '@/components/dashboard/views/ViewDelivery'
import ViewPuntos           from '@/components/dashboard/views/ViewPuntos'
import ViewTarjeta          from '@/components/dashboard/views/ViewTarjeta'
import ViewClientes         from '@/components/dashboard/views/ViewClientes'
import ViewCupones          from '@/components/dashboard/views/ViewCupones'
import ViewPush             from '@/components/dashboard/views/ViewPush'
import PlanLock             from '@/components/dashboard/ui/PlanLock'
import ViewEquipo           from '@/components/dashboard/views/ViewEquipo'
import ViewProximidad       from '@/components/dashboard/views/ViewProximidad'
import ViewCumple           from '@/components/dashboard/views/ViewCumpleanos'
import ViewReactivacion     from '@/components/dashboard/views/ViewReactivacion'
import ViewInsights         from '@/components/dashboard/views/ViewActivityInsights'
import ViewReseñas          from '@/components/dashboard/views/ViewResenas'
import ViewReferencias      from '@/components/dashboard/views/ViewReferencias'
import ViewRuleta           from '@/components/dashboard/views/ViewRuleta'
import ViewMetricasSucursal     from '@/components/dashboard/views/ViewMetricasSucursal'
import ViewDominioPersonalizado from '@/components/dashboard/views/ViewDominioPersonalizado'
import ViewRoi from '@/components/dashboard/views/ViewRoi'
import ViewImprimir         from '@/components/dashboard/views/ViewImprimir'
import ViewPerfil           from '@/components/dashboard/views/ViewPerfil'
import ViewPlan             from '@/components/dashboard/views/ViewPlan'
import ViewAyuda            from '@/components/dashboard/views/ViewAyuda'

// ── Types ─────────────────────────────────────────────────────────────────────
import type {
  Program, Card, Transaction, Stats,
  PushLog, PushSubscriber, NotifRecipient,
  StampModalState, ViewType, Branch,
} from '@/types/dashboard'

// ── Supabase client ───────────────────────────────────────────────────────────
const supabaseClient = createSupabaseClient()

// ── Main component ────────────────────────────────────────────────────────────
export default function NegocioDashboard() {
  // ── State ──────────────────────────────────────────────────────────────────
  const [programs, setPrograms]                   = useState<Program[]>([])
  const [selectedProgram, setSelectedProgram]     = useState<string | null>(null)
  const [cards, setCards]                         = useState<Card[]>([])
  const [transactions, setTransactions]           = useState<Transaction[]>([])
  const [stats, setStats]                         = useState<Stats>({ total: 0, stampsToday: 0, rewardsTotal: 0 })
  const [loading, setLoading]                     = useState(true)
  const [activeNav, setActiveNav]                 = useState<ViewType>('hoy')
  const [showWhatsNew, setShowWhatsNew]           = useState(false)
  const [stampError, setStampError]               = useState('')
  const [stampOk, setStampOk]                     = useState('')
  const [stampsDone, setStampsDone]               = useState(0)
  const [showScan, setShowScan]                   = useState(false)
  const [clientSearch, setClientSearch]           = useState({ q: '', n: 0 })
  const [showNewBranch, setShowNewBranch]         = useState(false)
  const [renameBranchId, setRenameBranchId]       = useState<string | null>(null)   // 'main' o id de sucursal
  const [branches, setBranches]                 = useState<Branch[]>([])
  const [selectedBranch, setSelectedBranch]       = useState<string | null>(null)   // null = Principal
  const [branchNotice, setBranchNotice]           = useState('')
  const [businessName, setBusinessName]           = useState('Mi negocio')
  const [userEmail, setUserEmail]                 = useState('')
  const [accessToken, setAccessToken]             = useState('')
  const [businessPlan, setBusinessPlan]           = useState('trial')
  const [extraLocales, setExtraLocales]           = useState(0)
  const [businessType, setBusinessType]           = useState('')
  const [planExpiresAt, setPlanExpiresAt]         = useState<string | null>(null)
  const [businessCreatedAt, setBusinessCreatedAt] = useState<string | null>(null)
  const [todayBdayCount, setTodayBdayCount]       = useState(0)
  const [upcomingBdays, setUpcomingBdays]         = useState<{ name: string; daysLeft: number }[]>([])
  const [pushLogs, setPushLogs]                   = useState<PushLog[]>([])
  const [pushSubscribers, setPushSubscribers]     = useState<PushSubscriber[]>([])
  const [salesByDay, setSalesByDay]               = useState<Record<string, number>>({})
  const [totalSales, setTotalSales]               = useState(0)
  const [stampModal, setStampModal]               = useState<StampModalState | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen]       = useState(false)
  const [notifMsg, setNotifMsg]                   = useState('')
  const [notifSending, setNotifSending]           = useState(false)
  const [notifSent, setNotifSent]                 = useState(false)
  const [notifError, setNotifError]               = useState('')
  const [notifSentCount, setNotifSentCount]       = useState(0)
  const [notifRecipients, setNotifRecipients]     = useState<NotifRecipient[]>([])
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('cal_dark') === '1'
    return false
  })

  function toggleDark() {
    setIsDark(d => {
      const next = !d
      localStorage.setItem('cal_dark', next ? '1' : '0')
      return next
    })
  }

  // ── Auth + programs fetch ──────────────────────────────────────────────────
  useEffect(() => {
    // Pre-load desde localStorage si viene de onboarding (evita flash)
    try {
      const newBizRaw = localStorage.getItem('cal_new_biz')
      if (newBizRaw) {
        const newBiz = JSON.parse(newBizRaw)
        if (newBiz.name) setBusinessName(newBiz.name)
        if (newBiz.plan) setBusinessPlan(newBiz.plan)
        if (newBiz.created_at) setBusinessCreatedAt(newBiz.created_at)
        localStorage.removeItem('cal_new_biz')
      }
    } catch {}

    let programsFetched = false

    async function loadPrograms(tok: string) {
      if (programsFetched) return
      try {
        const res = await fetch('/api/fidelizacion/my-programs', {
          headers: tok ? { Authorization: `Bearer ${tok}` } : {},
        })
        if (res.status === 401) return
        programsFetched = true
        const d = await res.json()
        if (!d.programs || d.programs.length === 0) {
          window.location.replace('/fidelizacion/onboarding')
          return
        }
        setPrograms(d.programs ?? [])
        if (d.programs?.length > 0) {
          setSelectedProgram(d.programs[0].id)
          const biz = d.programs[0].businesses
          if (biz?.name) setBusinessName(biz.name)
          if (biz?.plan) setBusinessPlan(biz.plan)
          setExtraLocales(Number(biz?.extra_locales ?? 0))
          setBusinessType(String(biz?.type ?? ''))
          if (biz?.plan_expires_at !== undefined) setPlanExpiresAt(biz.plan_expires_at)
          if (biz?.created_at) setBusinessCreatedAt(biz.created_at)
        }
        if (d.email) setUserEmail(d.email)
        setLoading(false)
      } catch {
        setLoading(false)
      }
    }

    const authTimeout = setTimeout(() => {
      if (!programsFetched) window.location.replace('/login')
    }, 6000)

    supabaseClient.auth.getSession().then(({ data }) => {
      const tok = data.session?.access_token ?? ''
      if (tok) setAccessToken(tok)
      loadPrograms(tok)
    })

    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      const tok = session?.access_token ?? ''
      if (tok) { setAccessToken(tok); loadPrograms(tok) }
    })

    return () => { subscription.unsubscribe(); clearTimeout(authTimeout) }
  }, [])

  // ── Clients + transactions fetch ──────────────────────────────────────────
  useEffect(() => {
    if (!selectedProgram) return
    setLoading(true)
    // Con token se manda Bearer; si la sesión vive solo en cookies, el servidor la lee igual
    const authH: HeadersInit = accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
    Promise.all([
      fetch(`/api/fidelizacion/admin/clients?program_id=${selectedProgram}`, { headers: authH }).then(r => r.json()),
      fetch(`/api/fidelizacion/admin/transactions?program_id=${selectedProgram}&limit=20`, { headers: authH }).then(r => r.json()),
    ]).then(([clientsData, txData]) => {
      const c: Card[] = clientsData.cards ?? []
      const t: Transaction[] = txData.transactions ?? []
      setCards(c)
      setTransactions(t)
      const today = new Date()
      const mm = today.getMonth() + 1
      const dd = today.getDate()
      setStats({
        total: c.length,
        stampsToday: t.filter(tx => tx.type === 'stamp' && new Date(tx.created_at).toDateString() === today.toDateString()).length,
        rewardsTotal: t.filter(tx => tx.type === 'reward').length,
      })
      const bdayToday = c.filter(card => {
        if (!card.birth_date) return false
        const [, bdM, bdD] = card.birth_date.split('-').map(Number)
        return bdM === mm && bdD === dd
      }).length
      setTodayBdayCount(bdayToday)
      const upcoming = c.flatMap(card => {
        if (!card.birth_date) return []
        const [, bdM, bdD] = card.birth_date.split('-').map(Number)
        const thisYear = new Date(today.getFullYear(), bdM - 1, bdD)
        if (thisYear < today) thisYear.setFullYear(today.getFullYear() + 1)
        const diff = Math.floor((thisYear.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000)
        if (diff > 0 && diff <= 7) return [{ name: card.name, daysLeft: diff }]
        return []
      }).sort((a, b) => a.daysLeft - b.daysLeft)
      setUpcomingBdays(upcoming)
      setLoading(false)
    }).catch(() => setLoading(false))

    fetch(`/api/fidelizacion/stats?program_id=${selectedProgram}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    })
      .then(r => r.json())
      .then(d => {
        setPushLogs(d.push_logs ?? [])
        setPushSubscribers(d.push_subscribers ?? [])
        setSalesByDay(d.sales_by_day ?? {})
        setTotalSales(d.total_sales ?? 0)
      }).catch(() => {})
  }, [selectedProgram, accessToken])

  // ── Sucursales del programa ───────────────────────────────────────────────
  useEffect(() => {
    if (!selectedProgram || !accessToken) return
    fetch(`/api/fidelizacion/branches?program_id=${selectedProgram}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(r => r.json())
      .then(d => {
        const list: Branch[] = d.branches ?? []
        setBranches(list)
        // Recordar la sucursal elegida la última vez (si todavía existe)
        let saved: string | null = null
        try { saved = localStorage.getItem(`cal_branch_${selectedProgram}`) } catch {}
        setSelectedBranch(list.some(b => b.id === saved) ? saved : null)
      })
      .catch(() => {})
  }, [selectedProgram, accessToken])

  // ── Actions ───────────────────────────────────────────────────────────────
  async function sendNotif(audience?: Audience) {
    if (!notifMsg.trim() || !selectedProgram) return
    setNotifSending(true); setNotifError('')
    try {
      const res = await fetch('/api/fidelizacion/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        body: JSON.stringify({ program_id: selectedProgram, title: `📣 ${businessName}`, body: notifMsg, ...(audience && audience.kind !== 'all' ? { audience } : {}) }),
      })
      const d = await res.json()
      setNotifSending(false)
      if (!res.ok || d.error) { setNotifError(d.error ?? `Error ${res.status}`); return }
      if (d.sent === 0) { setNotifError(d.message && d.message !== 'Sin suscriptores' ? d.message : 'Sin suscriptores — ningún cliente de ese grupo activó las notificaciones todavía.'); return }
      setNotifSentCount(d.sent)
      setNotifRecipients(d.recipients ?? [])
      setNotifSent(true)
      setNotifMsg('')
      setPushLogs(prev => [{
        id: Date.now().toString(), title: `📣 ${businessName}`, body: notifMsg,
        sent_to: d.sent, created_at: new Date().toISOString(),
      }, ...prev.slice(0, 4)])
    } catch { setNotifSending(false); setNotifError('Error de red al enviar. Revisá tu conexión.') }
  }

  async function manualStamp(cardId: string, purchaseAmount?: number, name?: string) {
    setStampOk('')
    const stampRes = await fetch('/api/fidelizacion/stamp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify({ card_id: cardId, program_id: selectedProgram, registered_by: 'manual', purchase_amount: purchaseAmount ?? null, branch_id: selectedBranch ?? undefined }),
    })
    // Con "solo sella el negocio" el servidor puede rechazar el sello (ya sellado hoy): se avisa en pantalla
    if (!stampRes.ok) {
      const body = await stampRes.json().catch(() => ({}))
      setStampError(body.error ?? 'No se pudo cargar el sello')
      purchaseAmount = undefined
    } else {
      setStampError('')
      setStampsDone(n => n + 1)
      setStampOk(`✅ Sello cargado${name ? ` a ${name}` : ''}.`)
      setTimeout(() => setStampOk(''), 5000)
    }
    const r = await fetch(`/api/fidelizacion/admin/clients?program_id=${selectedProgram}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    })
    const d = await r.json()
    setCards(d.cards ?? [])
    if (purchaseAmount) {
      const today = new Date().toISOString().slice(0, 10)
      setSalesByDay(prev => ({ ...prev, [today]: (prev[today] ?? 0) + purchaseAmount }))
      setTotalSales(prev => prev + purchaseAmount)
    }
  }

  /** El QR de la tarjeta lleva ?program=…&card=…: se abre la ventana de sello de ese cliente */
  function handleScan(text: string): string | null {
    let id: string | null = null
    try { id = new URL(text).searchParams.get('card') } catch {}
    const card = cards.find(c => c.id === id)
    if (!card) return 'Ese QR no es de un cliente de este programa.'
    setShowScan(false)
    setStampModal({ cardId: card.id, name: card.name })
    return null
  }

  function selectBranch(id: string) {
    const next = id === 'main' ? null : id
    setSelectedBranch(next)
    try {
      if (selectedProgram) {
        if (next) localStorage.setItem(`cal_branch_${selectedProgram}`, next)
        else localStorage.removeItem(`cal_branch_${selectedProgram}`)
      }
    } catch {}
  }

  function handleBranchRenamed(id: string, newName: string) {
    if (id === 'main') {
      setPrograms(ps => ps.map(p => p.id === selectedProgram ? { ...p, main_branch_name: newName } : p))
    } else {
      setBranches(bs => bs.map(b => b.id === id ? { ...b, name: newName } : b))
    }
    setRenameBranchId(null)
    setBranchNotice(`Listo: la sucursal ahora se llama "${newName}".`)
    setTimeout(() => setBranchNotice(''), 6000)
  }

  function handleBranchCreated(branch: Branch) {
    setBranches(bs => [...bs, branch])
    selectBranch(branch.id)
    setActiveNav('imprimir')
    setShowNewBranch(false)
    if (isPointsProgram) {
      setActiveNav('puntos')
      setBranchNotice(`¡Local "${branch.name}" creado! Elegilo en el menú: las compras que cargues quedan en ese local y los puntos valen en todos.`)
      setTimeout(() => setBranchNotice(''), 10000)
      return
    }
    setBranchNotice(`¡Sucursal "${branch.name}" creada! Imprimí su QR desde acá: los sellos que se den con ese QR cuentan en esta sucursal.`)
    setTimeout(() => setBranchNotice(''), 10000)
  }

  function handleLogoUploaded(url: string) {
    setPrograms(ps => ps.map(p => p.id === selectedProgram ? { ...p, logo_url: url } : p))
  }

  // ── Derived ───────────────────────────────────────────────────────────────
  const program = programs.find(p => p.id === selectedProgram)
  const isPointsProgram = program?.type === 'points'

  // Cada tipo de programa tiene sus propias pantallas: si quedó abierta una que no le corresponde, se pasa a la que sí
  useEffect(() => {
    if (!program) return
    const salesOnly: ViewType[] = ['hoy', 'sello-rapido', 'tarjeta', 'delivery', 'cupones', 'push', 'proximidad', 'reactivacion', 'insights', 'reseñas', 'referencias', 'ruleta', 'metricas', 'calculadora', 'imprimir']
    if (isPointsProgram && salesOnly.includes(activeNav)) setActiveNav('puntos')
    if (!isPointsProgram && activeNav === 'puntos') setActiveNav('hoy')
  }, [program?.id, isPointsProgram]) // eslint-disable-line react-hooks/exhaustive-deps
  const branchOptions = [
    { id: 'main', label: program?.main_branch_name?.trim() || 'Principal' },
    ...branches.map(b => ({ id: b.id, label: b.name })),
  ]
  const currentBranchLabel = branchOptions.find(b => b.id === (selectedBranch ?? 'main'))?.label ?? 'Principal'
  const renameLabel = branchOptions.find(b => b.id === renameBranchId)?.label ?? ''
  const planExpired = !!(planExpiresAt && new Date(planExpiresAt) < new Date())
  // Cuántos locales permite el plan (Starter 1, Pro 3, Ultimate sin límite): la principal cuenta como uno
  const canAddBranch = !planExpired && branches.length + 1 < maxLocales(businessPlan, extraLocales)
  // Estado de la prueba o del plan: activo, gracia de 1 día, o modo básico (tarjeta genérica)
  const planInfo = { plan: businessPlan, plan_expires_at: planExpiresAt, created_at: businessCreatedAt }
  const planStatus = planState(planInfo)
  const planLeft = planDaysLeft(planInfo)
  const isTrialPlan = businessPlan === 'trial'

  // Novedades: una vez por versión. Los negocios recién creados no lo ven (para ellos todo es nuevo).
  useEffect(() => {
    if (loading || !businessCreatedAt) return
    const ageDays = (Date.now() - new Date(businessCreatedAt).getTime()) / 86_400_000
    let seen: string | null = null
    try { seen = localStorage.getItem('cal_whatsnew_seen') } catch {}
    if (seen === APP_VERSION) return
    if (ageDays < 2) {
      try { localStorage.setItem('cal_whatsnew_seen', APP_VERSION) } catch {}
      return
    }
    const t = setTimeout(() => setShowWhatsNew(true), 2500)
    return () => clearTimeout(t)
  }, [loading, businessCreatedAt])

  function closeWhatsNew() {
    try { localStorage.setItem('cal_whatsnew_seen', APP_VERSION) } catch {}
    setShowWhatsNew(false)
  }

  // ── Loading screen ────────────────────────────────────────────────────────
  if (loading && programs.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
      </div>
    )
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-screen bg-zinc-50" data-dark={String(isDark)}>

      {/* Popup de novedades */}
      {showWhatsNew && <WhatsNewPopup onClose={closeWhatsNew} />}

      {/* Mobile header */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-[60] flex items-center justify-between px-4 h-14 bg-white border-b border-zinc-100">
        <button onClick={() => setMobileMenuOpen(true)} className="p-2 rounded-xl hover:bg-zinc-50 text-zinc-600">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
          </svg>
        </button>
        <span className="font-bold text-zinc-900 text-sm">Calificar</span>
        <button onClick={toggleDark} className="p-2 rounded-xl hover:bg-zinc-50 text-zinc-500">
          {isDark
            ? <Sun size={18} weight="regular" />
            : <Moon size={18} weight="regular" />
          }
        </button>
      </header>

      {/* Sidebar */}
      <Sidebar
        active={activeNav}
        onNav={setActiveNav}
        businessName={businessName}
        email={userEmail}
        bdayBadge={todayBdayCount}
        isDark={isDark}
        onDarkToggle={toggleDark}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        plan={businessPlan}
        planExpiresAt={planExpiresAt}
        branches={branchOptions}
        selectedBranch={selectedBranch ?? 'main'}
        onSelectBranch={selectBranch}
        canAddBranch={canAddBranch}
        onAddBranch={() => setShowNewBranch(true)}
        onRenameBranch={id => setRenameBranchId(id)}
        role={program?.role ?? 'owner'}
        onShowWhatsNew={() => setShowWhatsNew(true)}
        venueType={program?.venue_type ?? null}
        programType={program?.type ?? null}
        onScan={() => { setShowScan(true); setMobileMenuOpen(false) }}
        onSearch={q => { setClientSearch(s => ({ q, n: s.n + 1 })); setActiveNav('clientes') }}
      />

      {showScan && <ScanModal onCode={handleScan} onClose={() => setShowScan(false)} />}

      {/* Cambiar nombre de una sucursal */}
      {renameBranchId && selectedProgram && (
        <RenameBranchModal
          accessToken={accessToken}
          programId={selectedProgram}
          branchId={renameBranchId}
          currentName={renameLabel}
          onClose={() => setRenameBranchId(null)}
          onRenamed={handleBranchRenamed}
        />
      )}

      {/* Nueva sucursal */}
      {showNewBranch && selectedProgram && (
        <NewBranchModal
          accessToken={accessToken}
          programId={selectedProgram ?? ''}
          onClose={() => setShowNewBranch(false)}
          onCreated={handleBranchCreated}
        />
      )}

      {/* Stamp modal */}
      {stampModal && (
        <StampModal
          cardName={stampModal.name}
          onConfirm={async (amount) => {
            try { await manualStamp(stampModal.cardId, amount, stampModal.name) }
            catch { setStampError('No se pudo conectar. Revisá tu internet y mirá si el sello quedó cargado.') }
            setStampModal(null)
          }}
          onClose={() => setStampModal(null)}
        />
      )}

      {/* Main content */}
      <main className="flex-1 overflow-y-auto pt-14 md:pt-0">

        {/* Banner de prueba / plan: por vencer, en gracia o en modo básico */}
        {planStatus === 'basic' && (
          <div className="flex items-center justify-between gap-4 px-5 py-3 text-sm bg-red-600 text-white">
            <p className="font-medium">
              ⚠️ {isTrialPlan ? 'Tu prueba terminó' : 'Tu plan venció'}. Tu tarjeta se muestra genérica, con el nombre de tu negocio y la marca Calificar. Elegí un plan para recuperar tu diseño.
            </p>
            <button onClick={() => setActiveNav('plan')}
              className="flex-shrink-0 text-xs font-bold bg-white text-red-600 px-3 py-1.5 rounded-xl hover:opacity-90">
              Ver planes →
            </button>
          </div>
        )}
        {planStatus === 'grace' && (
          <div className="flex items-center justify-between gap-4 px-5 py-3 text-sm bg-amber-500 text-white">
            <p className="font-medium">
              ⏳ {isTrialPlan ? 'Tu prueba terminó' : 'Tu plan venció'}. Si no lo activás hoy, mañana tu tarjeta pasa a modo básico (genérica, con la marca Calificar).
            </p>
            <button onClick={() => setActiveNav('plan')}
              className="flex-shrink-0 text-xs font-bold bg-white text-amber-700 px-3 py-1.5 rounded-xl hover:opacity-90">
              Ver planes →
            </button>
          </div>
        )}
        {planStatus === 'active' && planLeft !== null && planLeft <= 3 && (
          <div className="flex items-center justify-between gap-4 px-5 py-3 text-sm bg-violet-600 text-white">
            <p className="font-medium">
              {isTrialPlan ? 'Tu prueba gratuita' : 'Tu plan'} {planLeft <= 1 ? 'vence hoy o mañana' : `vence en ${planLeft} días`}. Activá un plan para no perder el diseño de tu tarjeta.
            </p>
            <button onClick={() => setActiveNav('plan')}
              className="flex-shrink-0 text-xs font-bold bg-white text-violet-700 px-3 py-1.5 rounded-xl hover:opacity-90">
              Ver planes →
            </button>
          </div>
        )}

        {/* Sello rechazado (por ejemplo, el cliente ya recibió el de hoy) */}
        {stampError && (
          <div className="flex items-center justify-between gap-4 px-5 py-3 text-sm bg-amber-50 text-amber-900 border-b border-amber-200 font-medium">
            <p>⏳ {stampError}</p>
            <button onClick={() => setStampError('')} aria-label="Cerrar aviso" className="text-amber-700 hover:text-amber-900 text-lg leading-none">✕</button>
          </div>
        )}

        {stampOk && (
          <div role="status" className="px-5 py-3 text-sm bg-emerald-50 text-emerald-800 border-b border-emerald-100 font-medium">
            {stampOk}
          </div>
        )}

        {/* Aviso al crear una sucursal */}
        {branchNotice && (
          <div className="px-5 py-3 text-sm bg-emerald-50 text-emerald-800 border-b border-emerald-100 font-medium">
            {branchNotice}
          </div>
        )}

        {/* ── Vistas ── */}
        <div key={selectedProgram ?? 'none'}>
        {activeNav === 'hoy' && (
          <ViewHoy program={program} selectedProgram={selectedProgram} stats={stats} accessToken={accessToken} branchId={selectedBranch}
            transactions={transactions} notifMsg={notifMsg} setNotifMsg={setNotifMsg}
            notifSending={notifSending} notifSent={notifSent} sendNotif={sendNotif}
            businessName={businessName} cards={cards}
            pushLogs={pushLogs} salesByDay={salesByDay} totalSales={totalSales}
            onLogoNav={() => setActiveNav('tarjeta')}
            businessCreatedAt={businessCreatedAt} businessPlan={businessPlan}
            onNavPlan={() => setActiveNav('plan')}
            upcomingBdays={upcomingBdays} onNavBday={() => setActiveNav('cumple')}
            onStamp={() => setActiveNav('sello-rapido')} onScan={() => setShowScan(true)} />
        )}
        {activeNav === 'sello-rapido' && (
          selectedProgram ? (
            <ViewSelloRapido
            canConfigure={(program?.role ?? 'owner') === 'owner'}
              cards={cards}
              selectedProgram={selectedProgram}
              accessToken={accessToken}
              manualStamp={(id: string, name: string) => setStampModal({ cardId: id, name })}
              stampsDone={stampsDone}
              plan={businessPlan}
              planExpiresAt={planExpiresAt}
              branchId={selectedBranch}
              branchLabel={branches.length > 0 ? currentBranchLabel : undefined}
            />
          ) : loading ? (
            <div className="p-6 flex items-center gap-3 text-zinc-400">
              <div className="w-5 h-5 border-2 border-zinc-300 border-t-violet-500 rounded-full animate-spin" />
              <span className="text-sm">Cargando...</span>
            </div>
          ) : (
            <div className="p-6 max-w-md mx-auto pt-10 text-center">
              <p className="text-4xl mb-4">⚡</p>
              <p className="text-zinc-500 text-sm">Todavía no configuraste tu programa de fidelidad.</p>
            </div>
          )
        )}
        {activeNav === 'delivery' && selectedProgram && (
          <ViewDelivery
            venueType={program?.venue_type ?? null}
            selectedProgram={selectedProgram}
            accessToken={accessToken}
            branchId={selectedBranch}
            branchLabel={branches.length > 0 ? currentBranchLabel : undefined}
            canConfigure={(program?.role ?? 'owner') === 'owner'}
          />
        )}
        {activeNav === 'puntos' && selectedProgram && (
          <ViewPuntos
            selectedProgram={selectedProgram}
            accessToken={accessToken}
            branchId={selectedBranch}
            branchLabel={branches.length > 0 ? currentBranchLabel : undefined}
            canConfigure={(program?.role ?? 'owner') === 'owner'}
            birthdaysToday={cards.filter(c => daysUntilBirthday(c.birth_date) === 0).map(c => c.name)}
            onActivity={async () => {
              const r = await fetch(`/api/fidelizacion/admin/clients?program_id=${selectedProgram}`, { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} })
              const d = await r.json()
              setCards(d.cards ?? [])
            }}
          />
        )}
        {activeNav === 'tarjeta' && (
          <ViewTarjeta program={program} selectedProgram={selectedProgram}
            onLogoUploaded={handleLogoUploaded} accessToken={accessToken}
            plan={businessPlan} planExpiresAt={planExpiresAt}
            stats={stats} />
        )}
        {activeNav === 'clientes' && isPointsProgram && selectedProgram && (
          <ViewClientesPuntos initialSearch={clientSearch} program={program} selectedProgram={selectedProgram} accessToken={accessToken}
            branches={branchOptions} currentBranch={selectedBranch ?? 'main'} isOwner={(program?.role ?? 'owner') === 'owner'}
            onClientDeleted={(cardId: string) => setCards(prev => prev.filter(c => c.id !== cardId))} />
        )}
        {activeNav === 'clientes' && !isPointsProgram && (
          <ViewClientes cards={cards} program={program} selectedProgram={selectedProgram}
            initialSearch={clientSearch}
            loading={loading} manualStamp={(id: string, name: string) => setStampModal({ cardId: id, name })}
            accessToken={accessToken}
            canExport={canUse(businessPlan, 'export')}
            onClientAdded={async () => {
              const r = await fetch(`/api/fidelizacion/admin/clients?program_id=${selectedProgram}`, { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} })
              const d = await r.json()
              setCards(d.cards ?? [])
            }}
            onClientDeleted={(cardId: string) => setCards(prev => prev.filter(c => c.id !== cardId))} />
        )}
        {activeNav === 'cupones' && (
          <ViewCupones selectedProgram={selectedProgram} accessToken={accessToken} />
        )}
        {activeNav === 'push' && !canUse(businessPlan, 'push') && (
          <PlanLock title="Avisos push" minPlan="Pro" onSeePlans={() => setActiveNav('plan')}>
            Mandá promos y novedades al celular de tus clientes, a todos o a una sola persona. Está incluido desde el plan Pro.
          </PlanLock>
        )}
        {activeNav === 'push' && canUse(businessPlan, 'push') && (
          <ViewPush notifMsg={notifMsg} setNotifMsg={setNotifMsg}
            notifSending={notifSending} notifSent={notifSent} sendNotif={sendNotif}
            notifError={notifError} notifSentCount={notifSentCount} notifRecipients={notifRecipients}
            setNotifSent={setNotifSent} setNotifSentCount={setNotifSentCount} setNotifRecipients={setNotifRecipients}
            pushLogs={pushLogs} pushSubscribers={pushSubscribers}
            cards={cards} selectedProgram={selectedProgram} accessToken={accessToken}
            canReadyAudiences={canUse(businessPlan, 'audiences')} canCustomAudiences={canUse(businessPlan, 'audiences_custom')} />
        )}
        {activeNav === 'proximidad' && (
          <ViewProximidad selectedProgram={selectedProgram} isPro={canUse(businessPlan, 'proximity')}
            notifMsg={notifMsg} setNotifMsg={setNotifMsg}
            notifSending={notifSending} notifSent={notifSent} sendNotif={sendNotif}
            accessToken={accessToken} />
        )}
        {activeNav === 'cumple' && isPointsProgram && <ViewCumplePuntos cards={cards} />}
        {activeNav === 'cumple' && !isPointsProgram && (
          <ViewCumple selectedProgram={selectedProgram} cards={cards} isPro={canUse(businessPlan, 'birthday')} accessToken={accessToken} />
        )}
        {activeNav === 'reactivacion' && (
          <ViewReactivacion selectedProgram={selectedProgram} isPro={canUse(businessPlan, 'reactivation')} smartAllowed={canUse(businessPlan, 'reactivation_smart')} accessToken={accessToken} />
        )}
        {activeNav === 'insights' && (
          <ViewInsights selectedProgram={selectedProgram} isPro={canUse(businessPlan, 'insights')} accessToken={accessToken} />
        )}
        {activeNav === 'reseñas' && (
          <ViewReseñas selectedProgram={selectedProgram} isPro={canUse(businessPlan, 'reviews')} accessToken={accessToken} />
        )}
        {activeNav === 'referencias' && (
          <ViewReferencias selectedProgram={selectedProgram} isPro={canUse(businessPlan, 'referrals')} accessToken={accessToken} />
        )}
        {activeNav === 'ruleta' && (
          <ViewRuleta selectedProgram={selectedProgram} isPro={canUse(businessPlan, 'wheel')} accessToken={accessToken} />
        )}
        {activeNav === 'metricas' && (
          <ViewMetricasSucursal accessToken={accessToken} />
        )}
        {activeNav === 'dominio' && (
          <ViewDominioPersonalizado selectedProgram={selectedProgram} accessToken={accessToken} />
        )}
        {activeNav === 'equipo' && !canUseFor(program?.type, businessPlan, 'team') && (
          <PlanLock title="Equipo" minPlan={isPointsProgram ? 'Varios locales' : 'Ultimate'} onSeePlans={() => setActiveNav('plan')}>
            Sumá a tus empleados para que cada uno entre con su propio email y dé sellos sin usar tu contraseña. Está incluido en el plan Ultimate.
          </PlanLock>
        )}
        {activeNav === 'equipo' && canUseFor(program?.type, businessPlan, 'team') && (
          <ViewEquipo selectedProgram={selectedProgram} accessToken={accessToken}
            branches={branches.map(b => ({ id: b.id, label: b.name }))} />
        )}
        {activeNav === 'calculadora' && (
          <ViewRoi program={program} />
        )}
        {activeNav === 'imprimir' && (
          <ViewImprimir program={program} selectedProgram={selectedProgram} accessToken={accessToken}
            branchId={selectedBranch} branchLabel={branches.length > 0 ? currentBranchLabel : undefined} />
        )}
        {activeNav === 'perfil' && (
          <ViewPerfil program={program} selectedProgram={selectedProgram}
            businessName={businessName} onSaved={(name: string) => setBusinessName(name)}
            accessToken={accessToken} venueType={program?.venue_type ?? null}
            onVenueSaved={v => setPrograms(ps => ps.map(p => p.id === selectedProgram ? { ...p, venue_type: v } : p))}
            programType={program?.type ?? null}
            onProgramTypeSaved={t => { setPrograms(ps => ps.map(p => p.id === selectedProgram ? { ...p, type: t } : p)); setActiveNav(t === 'points' ? 'puntos' : 'hoy') }} />
        )}
        {activeNav === 'plan' && (
          <ViewPlan onNav={(id) => setActiveNav(id as ViewType)}
            programType={program?.type}
            plan={businessPlan} planExpiresAt={planExpiresAt} businessType={businessType} />
        )}
        {activeNav === 'ayuda' && <ViewAyuda onNav={(id) => setActiveNav(id as ViewType)} />}
        {activeNav === 'primeros-pasos' && <ViewAyuda onNav={(id) => setActiveNav(id as ViewType)} mode="primeros-pasos" />}
        </div>
      </main>
    </div>
  )
}
