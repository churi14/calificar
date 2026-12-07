/**
 * /api/fidelizacion/points/extras  (solo dueño; planes Varios locales y Caja integrada)
 * GET   ?program_id=  → puntos dobles, reportes de ventas y clientes que dejaron de venir
 * PATCH { program_id, double_days: [0..6] }
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyProgramOwner } from '@/lib/business-auth'
import { programCan, planRequiredBody } from '@/lib/program-plan'
import { getDoubleDays } from '@/lib/points-server'

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const DAY = 86_400_000
/** Fecha en Argentina (UTC-3), como 2026-12-07 */
const localDate = (iso: string | number) => new Date(new Date(iso).getTime() - 3 * 3_600_000).toISOString().slice(0, 10)

/** Lee de a 1000 (el máximo por consulta), hasta 20.000 filas */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await page(from, from + 999)
    if (error || !Array.isArray(data)) break
    rows.push(...(data as T[]))
    if (data.length < 1000) break
  }
  return rows
}

async function guard(req: NextRequest, programId: unknown) {
  if (typeof programId !== 'string' || !programId) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })
  if (!(await verifyProgramOwner(req, programId))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!(await programCan(programId, 'points_extras'))) return NextResponse.json(planRequiredBody('Varios locales'), { status: 403 })
  return null
}

type Move = { card_id: string; branch_id: string | null; amount: number; purchase_amount: number | null; created_at: string }
type Sale = { paid: number; branch_id: string | null; created_at: string; items: { name: string; price: number; qty: number }[] }

export async function GET(req: NextRequest) {
  const programId = req.nextUrl.searchParams.get('program_id')
  const denied = await guard(req, programId)
  if (denied) return denied
  const id = programId as string

  const since = (days: number) => new Date(Date.now() - days * DAY).toISOString()
  const [moves, cards, branches, hasTill] = await Promise.all([
    all<Move>((a, b) => db.from('loyalty_transactions').select('card_id, branch_id, amount, purchase_amount, created_at')
      .eq('program_id', id).eq('type', 'points').gte('created_at', since(180)).order('created_at', { ascending: false }).range(a, b)),
    all<{ id: string; name: string; phone: string | null; points: number }>((a, b) =>
      db.from('loyalty_cards').select('id, name, phone, points').eq('program_id', id).eq('active', true).order('id').range(a, b)),
    db.from('branches').select('id, name').eq('program_id', id).then(r => (r.data ?? []) as { id: string; name: string }[]),
    programCan(id, 'till'),
  ])
  // Con caja, las ventas salen de ahí (incluyen las de sin DNI). Sin caja, de las compras que sumaron puntos
  const sales = hasTill
    ? await all<Sale>((a, b) => db.from('till_sales').select('paid, branch_id, created_at, items')
        .eq('program_id', id).is('voided_at', null).gte('created_at', since(30)).order('created_at', { ascending: false }).range(a, b))
    : []
  const month = since(30)
  const purchases = sales.length
    ? sales.map(s => ({ amount: Number(s.paid), branch_id: s.branch_id, created_at: s.created_at }))
    : moves.filter(m => m.purchase_amount !== null && m.created_at >= month)
        .map(m => ({ amount: Number(m.purchase_amount), branch_id: m.branch_id, created_at: m.created_at }))

  const add = (map: Map<string, number>, key: string, value: number) => map.set(key, (map.get(key) ?? 0) + value)
  const byDate = new Map<string, number>(), byBranch = new Map<string, number>()
  const byCard = new Map<string, number>(), byProduct = new Map<string, number>()
  purchases.forEach(p => {
    add(byDate, localDate(p.created_at), p.amount)
    add(byBranch, p.branch_id ?? '', p.amount)
  })
  moves.filter(m => m.purchase_amount !== null && m.created_at >= month).forEach(m => add(byCard, m.card_id, Number(m.purchase_amount)))
  sales.forEach(s => (s.items ?? []).forEach(i => { if (i.name !== 'Producto') add(byProduct, i.name, i.price * i.qty) }))

  const names = new Map(cards.map(c => [c.id, c.name]))
  const top = (map: Map<string, number>, label: (k: string) => string | undefined) =>
    [...map].flatMap(([k, v]) => { const l = label(k); return l && v > 0 ? [[l, v] as [string, number]] : [] })
      .sort((a, b) => b[1] - a[1]).slice(0, 5)

  // Último día que compró cada uno (los movimientos vienen del más nuevo al más viejo)
  const last = new Map<string, string>()
  moves.forEach(m => { if (Number(m.purchase_amount) > 0 && !last.has(m.card_id)) last.set(m.card_id, m.created_at) })
  const inactive = cards.flatMap(c => {
    const at = last.get(c.id)
    const days = at ? Math.floor((Date.now() - new Date(at).getTime()) / DAY) : 0
    return days >= 30 ? [{ id: c.id, name: c.name, phone: c.phone, points: Number(c.points ?? 0), days }] : []
  }).sort((a, b) => a.days - b.days).slice(0, 50)

  const double = await getDoubleDays(id)
  return NextResponse.json({
    double_days: double.days,
    double_available: double.available,
    inactive,
    reports: {
      days: Array.from({ length: 7 }, (_, i) => { const d = localDate(Date.now() - (6 - i) * DAY); return [d, byDate.get(d) ?? 0] }),
      branches: branches.length ? top(byBranch, k => k ? branches.find(b => b.id === k)?.name : 'Principal') : [],
      clients: top(byCard, k => names.get(k)),
      products: top(byProduct, k => k),
    },
  })
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const denied = await guard(req, body.program_id)
  if (denied) return denied
  const days = Array.isArray(body.double_days) ? [...new Set<number>(body.double_days)].filter(d => Number.isInteger(d) && d >= 0 && d <= 6) : null
  if (!days) return NextResponse.json({ error: 'Días inválidos.' }, { status: 400 })
  const { error } = await db.from('loyalty_programs').update({ points_double_days: days }).eq('id', body.program_id)
  if (error) return NextResponse.json({ error: 'Falta actualizar la base de datos (points_double_days.sql).' }, { status: 503 })
  return NextResponse.json({ ok: true })
}
