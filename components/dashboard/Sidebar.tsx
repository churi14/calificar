'use client'

import React, { useState } from 'react'
import {
  House, Lightning, IdentificationCard, UsersThree, Tag, Bell, MapPin,
  Cake, ArrowCounterClockwise, ChartBar, Star, ShareNetwork,
  CirclesThree, GitBranch, Globe, Printer, Gear, Question,
  Rocket, Motorcycle, Coins, MagnifyingGlass, Calculator, IdentificationBadge, QrCode, Sun, Moon, PencilSimple,
} from '@phosphor-icons/react'
import { createClient as createSupabaseClient } from '@/lib/supabase/client'
import type { ViewType } from '@/types/dashboard'
import { APP_VERSION } from '@/lib/changelog'
import { deliveryNavLabel } from '@/lib/venue-type'
import { minPlanLabel, type Feature } from '@/lib/plan-features'
import { canUseFor } from '@/lib/points-plans'

const supabaseClient = createSupabaseClient()

interface SidebarProps {
  active: ViewType
  onNav: (id: ViewType) => void
  businessName: string
  email: string
  bdayBadge?: number
  isDark: boolean
  onDarkToggle: () => void
  isOpen: boolean
  onClose: () => void
  plan?: string
  planExpiresAt?: string | null
  /** Sucursales (programas) del negocio y la elegida */
  branches?: { id: string; label: string }[]
  selectedBranch?: string | null
  onSelectBranch?: (id: string) => void
  /** Solo Ultimate/gifted: muestra "+ Nueva sucursal" */
  canAddBranch?: boolean
  onAddBranch?: () => void
  /** Abre el popup para cambiar el nombre de una sucursal ('main' = la principal) */
  onRenameBranch?: (id: string) => void
  /** Rol de quien mira el panel: el equipo solo ve sellos, clientes y cupones */
  role?: 'owner' | 'staff'
  /** Abre el popup de novedades desde el número de versión */
  onShowWhatsNew?: () => void
  /** Tipo de local: solo cambia cómo se llama la sección de links a distancia */
  venueType?: string | null
  /** 'points' = programa de puntos por compra (menú propio); cualquier otro valor = sellos */
  programType?: string | null
  onScan?: () => void
  onSearch?: (query: string) => void
}

/** Lo que ve un miembro del equipo */
const STAFF_NAV: ViewType[] = ['hoy', 'sello-rapido', 'puntos', 'clientes', 'cupones']

/** Un programa de puntos por compra tiene su propio menú: nada de sellos, tarjeta de sellos ni cupones de sellos */
export const POINTS_NAV: ViewType[] = ['puntos', 'clientes', 'cumple', 'equipo']

type NavItem = { id: ViewType; label: string; Icon: React.ElementType; feature?: Feature }

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  { title: 'Día a día', items: [
    { id: 'hoy',          label: 'Hoy',                    Icon: House },
    { id: 'sello-rapido', label: 'Sello rápido',           Icon: Lightning },
    { id: 'puntos',       label: 'Puntos por compra',      Icon: Coins },
    { id: 'clientes',     label: 'Clientes',               Icon: UsersThree },
    { id: 'cupones',      label: 'Cupones',                Icon: Tag },
    { id: 'delivery',     label: 'Delivery / Dark kitchen', Icon: Motorcycle },
  ] },
  { title: 'Tu tarjeta', items: [
    { id: 'tarjeta',      label: 'Diseño y premios',       Icon: IdentificationCard },
    { id: 'imprimir',     label: 'Imprimir y compartir',   Icon: Printer },
    { id: 'dominio',      label: 'Dominio propio',         Icon: Globe, feature: 'custom_domain' },
  ] },
  { title: 'Campañas', items: [
    { id: 'push',         label: 'Avisos al celular',      Icon: Bell, feature: 'push' },
    { id: 'proximidad',   label: 'Avisos al pasar cerca',  Icon: MapPin, feature: 'proximity' },
    { id: 'cumple',       label: 'Cumpleaños',             Icon: Cake, feature: 'birthday' },
    { id: 'reactivacion', label: 'Recuperar clientes',     Icon: ArrowCounterClockwise, feature: 'reactivation' },
    { id: 'reseñas',      label: 'Reseñas Google',         Icon: Star, feature: 'reviews' },
    { id: 'referencias',  label: 'Referidos',              Icon: ShareNetwork, feature: 'referrals' },
    { id: 'ruleta',       label: 'Ruleta de la suerte',    Icon: CirclesThree, feature: 'wheel' },
  ] },
  { title: 'Resultados', items: [
    { id: 'insights',     label: 'Estadísticas',           Icon: ChartBar, feature: 'insights' },
    { id: 'metricas',     label: 'Métricas por sucursal',  Icon: GitBranch, feature: 'branch_metrics' },
    { id: 'calculadora',  label: 'Calculadora de ganancias', Icon: Calculator },
  ] },
  { title: 'Configuración', items: [
    { id: 'equipo',       label: 'Equipo',                 Icon: IdentificationBadge, feature: 'team' },
  ] },
]

export default function Sidebar({
  active,
  onNav,
  businessName,
  email,
  bdayBadge = 0,
  isDark,
  onDarkToggle,
  isOpen,
  onClose,
  plan = 'trial',
  planExpiresAt = null,
  branches = [],
  selectedBranch = null,
  onSelectBranch,
  canAddBranch = false,
  onAddBranch,
  onRenameBranch,
  role = 'owner',
  onShowWhatsNew,
  venueType = null,
  programType = null,
  onScan,
  onSearch,
}: SidebarProps) {
  const [settingsOpen, setSettingsOpen] = useState(active === 'perfil' || active === 'plan')
  const [branchOpen, setBranchOpen] = useState(false)
  const [query, setQuery] = useState('')
  // Se muestra el selector si hay más de una sucursal o si puede agregar
  const showBranchPicker = branches.length > 1 || canAddBranch
  const currentBranch = branches.find(b => b.id === selectedBranch) ?? branches[0]

  function navigate(id: ViewType) {
    onNav(id)
    onClose()
  }

  return (
    <>
      {/* Overlay móvil */}
      {isOpen && (
        <div className="fixed inset-0 z-40 bg-black bg-opacity-50 md:hidden" onClick={onClose} />
      )}

      <aside className={`w-60 flex-shrink-0 border-r border-zinc-100 bg-white flex flex-col h-screen overflow-y-auto z-50 transition-transform duration-200
        fixed top-0 left-0 md:sticky md:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>

        {/* Logo */}
        <div className="px-5 py-5 border-b border-zinc-100">
          <button onClick={() => onNav('hoy')} className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-zinc-900 flex items-center justify-center flex-shrink-0">
              <span className="text-white text-[10px] font-black tracking-tighter">ca</span>
            </span>
            <span className="font-semibold text-sm text-zinc-900 tracking-tight">calificar</span>
          </button>
        </div>

        {/* Selector de sucursal */}
        {showBranchPicker && (
          <div className="px-4 pt-3">
            <button
              onClick={() => setBranchOpen(o => !o)}
              className="w-full flex items-center gap-2 bg-zinc-50 border border-zinc-150 hover:border-zinc-300 rounded-lg px-3 py-2 text-left transition-colors"
              aria-expanded={branchOpen}
            >
              <GitBranch size={14} className="text-violet-500 flex-shrink-0" weight="bold" />
              <span className="flex-1 min-w-0">
                <span className="block text-[9px] font-bold uppercase tracking-widest text-zinc-400 leading-none mb-0.5">Sucursal</span>
                <span className="block text-sm font-medium text-zinc-800 truncate">{currentBranch?.label ?? 'Principal'}</span>
              </span>
              <span className="text-zinc-400 text-[10px]">{branchOpen ? '▲' : '▼'}</span>
            </button>
            {branchOpen && (
              <div className="mt-1 rounded-lg border border-zinc-150 bg-white shadow-sm overflow-hidden">
                {branches.map(b => (
                  <div
                    key={b.id}
                    className={`flex items-center transition-colors ${
                      b.id === selectedBranch ? 'bg-violet-50' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <button
                      onClick={() => { onSelectBranch?.(b.id); setBranchOpen(false); onClose() }}
                      className={`flex-1 min-w-0 text-left px-3 py-2 text-sm truncate ${
                        b.id === selectedBranch ? 'text-violet-700 font-semibold' : 'text-zinc-600'
                      }`}
                    >
                      {b.id === selectedBranch ? '✓ ' : ''}{b.label}
                    </button>
                    {onRenameBranch && (
                      <button
                        onClick={() => { setBranchOpen(false); onRenameBranch(b.id) }}
                        title="Cambiar nombre"
                        aria-label={`Cambiar nombre de ${b.label}`}
                        className="px-2.5 py-2 text-zinc-300 hover:text-violet-600 transition-colors flex-shrink-0"
                      >
                        <PencilSimple size={13} weight="bold" />
                      </button>
                    )}
                  </div>
                ))}
                {canAddBranch && (
                  <button
                    onClick={() => { setBranchOpen(false); onAddBranch?.() }}
                    className="w-full text-left px-3 py-2 text-sm font-semibold text-violet-600 hover:bg-violet-50 border-t border-zinc-100 transition-colors"
                  >
                    ＋ Nueva sucursal
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Búsqueda + CTA */}
        <form
          className="px-4 pt-3 pb-2"
          onSubmit={e => { e.preventDefault(); onSearch?.(query.trim()); onClose() }}
        >
          <div className="flex items-center gap-2 bg-zinc-50 border border-zinc-150 rounded-lg px-3 py-2">
            <MagnifyingGlass size={14} className="text-zinc-400 flex-shrink-0" weight="regular" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar un cliente y Enter"
              aria-label="Buscar un cliente"
              className="bg-transparent text-sm text-zinc-700 placeholder-zinc-400 focus:outline-none w-full"
            />
          </div>
        </form>
        {/* En Puntos se busca por DNI en la caja: escanear solo confunde */}
        {programType !== 'points' && (
          <div className="px-4 pb-3 pt-1">
            <button
              onClick={onScan}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg font-medium text-sm text-white bg-zinc-900 hover:bg-zinc-800 transition-colors active:scale-[0.98]"
            >
              <QrCode size={15} weight="bold" />
              Escanear un cliente
            </button>
          </div>
        )}

        {/* Nav principal */}
        <nav className="flex-1 px-3 space-y-0.5 pb-2">
          {NAV_GROUPS.map(group => {
            const items = group.items
              .filter(item => role === 'owner' || STAFF_NAV.includes(item.id))
              .filter(item => programType === 'points' ? POINTS_NAV.includes(item.id) : item.id !== 'puntos')
            if (items.length === 0) return null
            return (
              <div key={group.title} className="pb-1">
                <p className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400">{group.title}</p>
                {items.map(item => {
                  const isActive = active === item.id
                  const locked = !!item.feature && !canUseFor(programType, plan, item.feature)
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all text-left ${
                        isActive
                          ? 'bg-zinc-900 text-white font-medium'
                          : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800'
                      }`}
                    >
                      <item.Icon size={16} weight={isActive ? 'fill' : 'regular'} className="flex-shrink-0" />
                      <span className="flex-1">{item.id === 'delivery' ? deliveryNavLabel(venueType) : item.label}</span>
                      {locked && (
                        <span className="text-[9px] font-bold uppercase text-violet-600 bg-violet-50 rounded px-1.5 py-0.5 flex-shrink-0">
                          {programType === 'points' ? 'Varios locales' : minPlanLabel(item.feature!)}
                        </span>
                      )}
                      {item.id === 'cumple' && bdayBadge > 0 && (
                        <span className="w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center flex-shrink-0">
                          {bdayBadge}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )
          })}

          {/* Ajustes (colapsable): solo para el dueño */}
          {role === 'owner' && <div>
            <button
              onClick={() => setSettingsOpen(o => !o)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800 transition-all"
            >
              <span className="flex items-center gap-3">
                <Gear size={16} weight="regular" className="flex-shrink-0" />
                Ajustes
              </span>
              <span className="text-zinc-400 text-[10px]">{settingsOpen ? '▲' : '▼'}</span>
            </button>
            {settingsOpen && (
              <div className="ml-8 mt-0.5 space-y-0.5">
                {([['perfil', 'Perfil del negocio'], ['plan', 'Plan']] as [ViewType, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => navigate(id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-all ${
                      active === id
                        ? 'text-zinc-900 font-semibold bg-zinc-100'
                        : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>}

          <button
            onClick={() => navigate('ayuda')}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800 transition-all text-left"
          >
            <Question size={16} weight="regular" className="flex-shrink-0" /> Ayuda
          </button>
          <button
            onClick={() => navigate('primeros-pasos')}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800 transition-all text-left"
          >
            <Rocket size={16} weight="regular" className="flex-shrink-0" /> Primeros pasos
          </button>
        </nav>

        {/* Footer */}
        <div className="border-t border-zinc-100 p-4">
          {/* Business avatar */}
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm flex-shrink-0 bg-zinc-800">
              {businessName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-900 truncate">{businessName}</p>
              <p className="text-[10px] text-zinc-400 truncate">{email}</p>
            </div>
          </div>

          {/* Plan badge */}
          {(() => {
            const isExpired = planExpiresAt ? new Date(planExpiresAt) < new Date() : false
            const isPaid = ['pro', 'ultimate', 'gifted', 'starter', 'beauty'].includes(plan) && !isExpired
            if (isPaid) {
              const planLabels: Record<string, string> = {
                beauty: 'Beauty', starter: 'Starter', pro: 'Pro', ultimate: 'Ultimate', gifted: 'Ultimate 🎁',
              }
              const planColors: Record<string, string> = {
                beauty: 'bg-pink-50 text-pink-600',
                starter: 'bg-blue-50 text-blue-600',
                pro: 'bg-violet-50 text-violet-700',
                ultimate: 'bg-amber-50 text-amber-700',
                gifted: 'bg-green-50 text-green-700',
              }
              const color = planColors[plan] ?? 'bg-zinc-50 text-zinc-500'
              return (
                <div className={`rounded-lg px-3 py-2 mb-2 ${color.split(' ')[0]}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-semibold ${color.split(' ')[1]}`}>
                      ● {planLabels[plan] ?? plan}
                    </span>
                    {planExpiresAt && (
                      <span className="text-[10px] text-zinc-400">
                        hasta {new Date(planExpiresAt).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}
                      </span>
                    )}
                  </div>
                </div>
              )
            }
            return (
              <button
                onClick={() => navigate('plan')}
                className={`w-full rounded-lg px-3 py-2.5 mb-2 text-left transition-all hover:opacity-90 active:scale-[0.98] ${
                  isExpired ? 'bg-red-600' : 'bg-zinc-900'
                }`}
              >
                <p className="text-white font-semibold text-xs">
                  {isExpired ? 'Plan vencido' : 'Prueba gratuita'}
                </p>
                <p className="text-white/60 text-[10px] mt-0.5">
                  {isExpired ? 'Renovar plan →' : 'Mejorar plan →'}
                </p>
              </button>
            )
          })()}

          {/* Cerrar sesión + Dark toggle */}
          <div className="flex items-center justify-between mb-2">
            <button
              onClick={async () => {
                await supabaseClient.auth.signOut()
                window.location.href = '/'
              }}
              className="text-[10px] text-zinc-400 hover:text-zinc-600 transition-colors"
            >
              ↩ Cerrar sesión
            </button>
            <button
              onClick={onDarkToggle}
              title={isDark ? 'Modo claro' : 'Modo oscuro'}
              className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all hover:bg-zinc-100 ${isDark ? 'bg-zinc-700' : ''}`}
            >
              {isDark
                ? <Sun size={15} weight="regular" className="text-zinc-300" />
                : <Moon size={15} weight="regular" className="text-zinc-500" />
              }
            </button>
          </div>

          {onShowWhatsNew && (
            <button
              onClick={() => { onShowWhatsNew(); onClose() }}
              className="text-[10px] text-zinc-400 hover:text-violet-600 transition-colors"
            >
              ✦ Novedades · v{APP_VERSION}
            </button>
          )}
        </div>
      </aside>
    </>
  )
}
