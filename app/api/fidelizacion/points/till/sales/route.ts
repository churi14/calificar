/**
 * /api/fidelizacion/points/till/sales
 * GET    ?program_id=&branch_id=&from=ISO  → ventas del local desde esa fecha
 * POST   { program_id, branch_id?, items, off, method, card_id?, use_points? }
 *        Las cuentas se hacen acá: promos, descuento y puntos.
 * DELETE ?program_id=&id=  → anular (solo dueño); no borra, y devuelve los puntos
 */
import { NextRequest, NextResponse } from 'next/server'
import { db, fail, tillAccess } from '@/lib/till-server'
import { getPointsRules, isDoubleToday } from '@/lib/points-server'
import { computeSale, doubled, pesosAvailable } from '@/lib/points'
import { METHOD_KEYS, SALE_OFFS, isPromo, lineTotal, type Item } from '@/lib/till'

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const a = await tillAccess(req, q.get('program_id'), q.get('branch_id'))
  if (a.response) return a.response
  const from = new Date(q.get('from') ?? '')
  if (Number.isNaN(from.getTime())) return fail('Fecha inválida.')
  let query = db.from('till_sales')
    .select('id, created_at, method, client_name, total, discount, paid, voided_at')
    .eq('program_id', a.programId).gte('created_at', from.toISOString())
    .order('created_at', { ascending: false }).limit(1000)
  query = a.branchId ? query.eq('branch_id', a.branchId) : query.is('branch_id', null)
  const { data, error } = await query
  if (error) return fail('No se pudieron leer las ventas.', 500)
  return NextResponse.json({ sales: data })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const a = await tillAccess(req, body.program_id, body.branch_id)
  if (a.response) return a.response

  const method = METHOD_KEYS.find(m => m === body.method)
  if (!method) return fail('Elegí cómo paga.')
  const off = SALE_OFFS.includes(body.off) ? (body.off as number) : 0
  const raw: Record<string, unknown>[] = Array.isArray(body.items) ? body.items : []
  const items: Item[] = raw.slice(0, 200).map(i => ({
    name: String(i?.name ?? 'Producto').slice(0, 80),
    price: Math.round(Number(i?.price)),
    qty: Math.round(Number(i?.qty)),
    promo: isPromo(i?.promo) ? i.promo : '',
  }))
  if (items.length === 0 || items.some(i => !(i.price > 0 && i.price <= 100_000_000 && i.qty > 0 && i.qty <= 999))) {
    return fail('Revisá los productos de la venta.')
  }
  const subtotal = items.reduce((s, i) => s + lineTotal(i), 0)
  const total = Math.round(subtotal * (100 - off) / 100)
  if (total <= 0) return fail('El total tiene que ser mayor a cero.')

  let card: { id: string; name: string; points: number } | null = null
  let points = { discount: 0, toPay: total, pointsEarned: 0, pointsUsed: 0 }
  const { rules } = await getPointsRules(a.programId)
  if (body.card_id) {
    const { data } = await db.from('loyalty_cards').select('id, name, points')
      .eq('id', String(body.card_id)).eq('program_id', a.programId).eq('active', true).maybeSingle()
    if (!data) return fail('Cliente no encontrado.', 404)
    card = data
    if (rules.enabled) {
      const balance = Number(data.points ?? 0)
      const discount = body.use_points ? Math.min(pesosAvailable(balance, rules), total) : 0
      const result = computeSale({ total, discount, balance, rules: doubled(rules, await isDoubleToday(a.programId)) })
      if (!result.ok) return fail(result.error)
      points = result
    }
  }

  const { data: balance, error } = await db.rpc('loyalty_till_sale', {
    p_program: a.programId, p_branch: a.branchId, p_card: card?.id ?? null, p_client: card?.name ?? null,
    p_method: method, p_total: subtotal, p_discount: subtotal - points.toPay, p_paid: points.toPay,
    p_earn: points.pointsEarned, p_use: points.pointsUsed, p_points_discount: points.discount,
    p_items: items, p_user: a.userId,
  })
  if (error) {
    console.error('[CAJA] Error en loyalty_till_sale:', error)
    return fail('No se pudo registrar la venta.', 500)
  }
  if (balance === null) return fail('El saldo del cliente cambió. Buscalo de nuevo.', 409)

  return NextResponse.json({
    ok: true, paid: points.toPay, client: card?.name ?? '', earned: points.pointsEarned, balance: Number(balance),
  })
}

export async function DELETE(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const a = await tillAccess(req, q.get('program_id'), null)
  if (a.response) return a.response
  if (!a.owner) return fail('Solo el dueño puede anular ventas.', 403)
  const { data, error } = await db.rpc('loyalty_till_void', { p_sale: q.get('id'), p_program: a.programId })
  if (error) return fail('No se pudo anular.', 500)
  if (!data) return fail('Esa venta ya estaba anulada.', 409)
  return NextResponse.json({ ok: true })
}
