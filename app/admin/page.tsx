import Link from 'next/link'
import { createServiceClient } from '@/lib/supabase/server'
import { formatDate, planLabel, planColor } from '@/lib/utils'
import AdminChart from './AdminChart'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const supabase = createServiceClient()

  const weekAgo = new Date()
  weekAgo.setDate(weekAgo.getDate() - 7)
  const weekAgoISO = weekAgo.toISOString()

  const head = { count: 'exact' as const, head: true }
  const [
    { count: totalClients },
    { count: totalPrograms },
    { count: totalCards },
    { count: newClientsWeek },
    { count: newProgramsWeek },
    { count: newCardsWeek },
  ] = await Promise.all([
    supabase.from('profiles').select('*', head).or('role.eq.business,role.is.null'),
    supabase.from('loyalty_programs').select('*', head).eq('active', true),
    supabase.from('loyalty_cards').select('*', head),
    supabase.from('profiles').select('*', head).or('role.eq.business,role.is.null').gte('created_at', weekAgoISO),
    supabase.from('loyalty_programs').select('*', head).eq('active', true).gte('created_at', weekAgoISO),
    supabase.from('loyalty_cards').select('*', head).gte('created_at', weekAgoISO),
  ])

  // Scans de todos los QR dinámicos (de a 1000, el máximo por consulta)
  let qrScans = 0
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from('qr_redirects').select('code, scan_count').order('code').range(from, from + 999)
    qrScans += (data ?? []).reduce((sum, q) => sum + (q.scan_count ?? 0), 0)
    if ((data?.length ?? 0) < 1000) break
  }

  // Tarjetas nuevas por día (últimos 7 días)
  const { data: recentCards } = await supabase
    .from('loyalty_cards')
    .select('created_at')
    .gte('created_at', weekAgoISO)

  const cardsByDay: Record<string, number> = {}
  for (const card of recentCards ?? []) {
    const day = (card.created_at as string).slice(0, 10)
    cardsByDay[day] = (cardsByDay[day] ?? 0) + 1
  }

  const chartDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    const key = d.toISOString().slice(0, 10)
    return { date: key, count: cardsByDay[key] ?? 0 }
  })

  // Últimos 5 clientes
  const { data: recentClients } = await supabase
    .from('profiles')
    .select('id, name, email, plan, created_at')
    .or('role.eq.business,role.is.null')
    .order('created_at', { ascending: false })
    .limit(5)

  // Últimos 5 negocios creados
  const { data: recentBusinesses } = await supabase
    .from('businesses')
    .select('id, name, type, plan, created_at')
    .order('created_at', { ascending: false })
    .limit(5)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Panel Admin</h1>
        <p className="text-sm text-gray-500 mt-0.5">Vista global de la plataforma</p>
      </div>

      {/* STATS GLOBALES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
        {[
          { label: 'Cuentas', value: totalClients ?? 0, delta: newClientsWeek ?? 0, icon: '👥' },
          { label: 'Tarjetas de sellos activas', value: totalPrograms ?? 0, delta: newProgramsWeek ?? 0, icon: '🎴' },
          { label: 'Clientes de tus negocios', value: totalCards ?? 0, delta: newCardsWeek ?? 0, icon: '🙋' },
          { label: 'Scans de QR', value: qrScans, delta: null, icon: '🔲' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-2xl border border-gray-200 p-5 md:p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 text-xl">{s.icon}</div>
            <div className="mt-5 flex items-end justify-between gap-2">
              <div>
                <p className="text-sm text-gray-500">{s.label}</p>
                <p className="mt-2 text-3xl font-bold text-gray-800">{s.value}</p>
              </div>
              {s.delta !== null && s.delta > 0 && (
                <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-sm font-medium text-green-600 whitespace-nowrap">
                  ↑ {s.delta} <span className="hidden 2xl:inline">esta semana</span>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* GRÁFICO */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-bold text-gray-900">Tarjetas nuevas, últimos 7 días</h2>
            <p className="text-xs text-gray-400 mt-0.5">{newCardsWeek ?? 0} clientes se anotaron esta semana</p>
          </div>
        </div>
        <AdminChart days={chartDays} unit="tarjeta" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ÚLTIMOS CLIENTES */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-gray-900">Últimos clientes</h2>
            <Link href="/admin/clientes" className="text-xs text-gray-500 hover:text-gray-700">Ver todos →</Link>
          </div>
          {!recentClients?.length ? (
            <p className="text-sm text-gray-400 text-center py-8">Sin clientes todavía</p>
          ) : (
            <div className="space-y-1">
              {recentClients.map(c => (
                <Link key={c.id} href={`/admin/clientes/${c.id}`}
                  className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 transition-colors group">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-600 flex-shrink-0">
                      {c.name?.charAt(0)?.toUpperCase() ?? '?'}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900 leading-tight">{c.name ?? '—'}</p>
                      <p className="text-xs text-gray-400">{c.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${planColor(c.plan)}`}>
                      {planLabel(c.plan)}
                    </span>
                    <span className="text-xs text-gray-300 hidden sm:inline">{formatDate(c.created_at)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
          <div className="mt-4 pt-4 border-t border-gray-50">
            <Link href="/admin/clientes/nuevo"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-dashed border-gray-200 text-sm text-gray-400 hover:text-gray-700 hover:border-gray-300 transition-colors">
              + Crear nuevo cliente
            </Link>
          </div>
        </div>

        {/* ÚLTIMOS NEGOCIOS */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-gray-900">Últimos negocios</h2>
            <Link href="/admin/fidelizacion" className="text-xs text-gray-500 hover:text-gray-700">Ver todos →</Link>
          </div>
          {!recentBusinesses?.length ? (
            <p className="text-sm text-gray-400 text-center py-8">Sin negocios todavía</p>
          ) : (
            <div className="space-y-1">
              {recentBusinesses.map(b => (
                <div key={b.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 transition-colors">
                  <div>
                    <p className="text-sm font-semibold text-gray-900 leading-tight">{b.name}</p>
                    <p className="text-xs text-gray-400">{b.type ?? '—'} · plan {b.plan ?? 'trial'}</p>
                  </div>
                  <p className="text-xs text-gray-300 flex-shrink-0">{formatDate(b.created_at)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
