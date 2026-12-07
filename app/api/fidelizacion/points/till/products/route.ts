/**
 * /api/fidelizacion/points/till/products
 * GET    ?program_id=  → productos y reglas de puntos. `available:false` si falta correr points_till.sql
 * POST   { program_id, products: [{ code?, name, price, category? }] }  alta o importación (por código)
 * PATCH  { program_id, id, price?, promo?, fav? }  o  { program_id, ids, percent?, promo? }  (solo dueño)
 * DELETE ?program_id=&id=  (solo dueño)
 */
import { NextRequest, NextResponse } from 'next/server'
import { db, fail, tillAccess } from '@/lib/till-server'
import { getPointsRules } from '@/lib/points-server'
import { isPromo } from '@/lib/till'

const COLUMNS = 'id, code, name, price, category, promo, fav'
const money = (v: unknown) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 && n <= 100_000_000 ? n : null }

export async function GET(req: NextRequest) {
  const a = await tillAccess(req, req.nextUrl.searchParams.get('program_id'), null)
  if (a.response) return a.response
  const { data, error } = await db.from('till_products').select(COLUMNS).eq('program_id', a.programId).order('name').limit(1000)
  if (error) return NextResponse.json({ available: false, products: [] })
  const { rules } = await getPointsRules(a.programId)
  return NextResponse.json({ available: true, products: data, rules })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const a = await tillAccess(req, body.program_id, null)
  if (a.response) return a.response
  const list = Array.isArray(body.products) ? body.products.slice(0, 500) : []
  // El equipo puede cargar de a uno (lo que escanea y no existe); importar es del dueño
  if (!a.owner && list.length > 1) return fail('Solo el dueño puede importar productos.', 403)

  const rows = list.flatMap((p: Record<string, unknown>) => {
    const name = String(p?.name ?? '').trim().slice(0, 80)
    const price = money(p?.price)
    if (!name || !price) return []
    return [{
      program_id: a.programId, code: String(p.code ?? '').trim().slice(0, 40) || null, name, price,
      category: String(p.category ?? '').trim().slice(0, 40) || 'Sin categoría',
    }]
  })
  if (rows.length === 0) return fail('Completá nombre y precio.')
  // Dos filas con el mismo código: queda la última
  const unique = [...new Map(rows.map((r: { code: string | null }, i: number) => [r.code ?? `#${i}`, r])).values()]
  const query = a.owner
    ? db.from('till_products').upsert(unique, { onConflict: 'program_id,code' })
    : db.from('till_products').insert(unique)
  const { data, error } = await query.select(COLUMNS)
  if (error) return fail('No se pudo guardar el producto.', 500)
  return NextResponse.json({ ok: true, products: data })
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const a = await tillAccess(req, body.program_id, null)
  if (a.response) return a.response
  if (!a.owner) return fail('Solo el dueño puede cambiar precios.', 403)

  const patch: Record<string, unknown> = {}
  if (isPromo(body.promo)) patch.promo = body.promo
  if (typeof body.fav === 'boolean') patch.fav = body.fav
  if (money(body.price) !== null && body.price !== undefined) patch.price = money(body.price)
  const ids: string[] = Array.isArray(body.ids) ? body.ids.slice(0, 1000) : body.id ? [body.id] : []
  if (ids.length === 0) return fail('No hay productos para cambiar.')

  const percent = Number(body.percent)
  if (Number.isFinite(percent) && percent !== 0) {
    if (percent < -90 || percent > 500) return fail('Revisá el porcentaje.')
    const { data } = await db.from('till_products').select('program_id, ' + COLUMNS).eq('program_id', a.programId).in('id', ids)
    const rows = ((data ?? []) as unknown as { price: number }[]).map(p => ({ ...p, price: Math.round(Number(p.price) * (1 + percent / 100) / 10) * 10 }))
    const { error } = await db.from('till_products').upsert(rows)
    if (error) return fail('No se pudieron cambiar los precios.', 500)
  } else {
    if (Object.keys(patch).length === 0) return fail('No hay nada para cambiar.')
    const { error } = await db.from('till_products').update(patch).eq('program_id', a.programId).in('id', ids)
    if (error) return fail('No se pudo guardar.', 500)
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const a = await tillAccess(req, q.get('program_id'), null)
  if (a.response) return a.response
  if (!a.owner) return fail('Solo el dueño puede borrar productos.', 403)
  const { error } = await db.from('till_products').delete().eq('program_id', a.programId).eq('id', q.get('id') ?? '')
  if (error) return fail('No se pudo borrar.', 500)
  return NextResponse.json({ ok: true })
}
