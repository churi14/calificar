/**
 * /api/fidelizacion/points/till/expenses  (gastos y retiros de la caja)
 * GET  ?program_id=&branch_id=&from=ISO
 * POST { program_id, branch_id?, concept, amount }
 */
import { NextRequest, NextResponse } from 'next/server'
import { db, fail, tillAccess } from '@/lib/till-server'

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const a = await tillAccess(req, q.get('program_id'), q.get('branch_id'))
  if (a.response) return a.response
  const from = new Date(q.get('from') ?? '')
  if (Number.isNaN(from.getTime())) return fail('Fecha inválida.')
  let query = db.from('till_expenses').select('id, created_at, concept, amount')
    .eq('program_id', a.programId).gte('created_at', from.toISOString())
    .order('created_at', { ascending: false }).limit(200)
  query = a.branchId ? query.eq('branch_id', a.branchId) : query.is('branch_id', null)
  const { data, error } = await query
  if (error) return fail('No se pudieron leer los gastos.', 500)
  return NextResponse.json({ expenses: data })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const a = await tillAccess(req, body.program_id, body.branch_id)
  if (a.response) return a.response
  const concept = String(body.concept ?? '').trim().slice(0, 80)
  const amount = Math.round(Number(body.amount))
  if (!concept || !(amount > 0 && amount <= 100_000_000)) return fail('Completá en qué y cuánto.')
  const { error } = await db.from('till_expenses').insert({ program_id: a.programId, branch_id: a.branchId, concept, amount })
  if (error) return fail('No se pudo anotar.', 500)
  return NextResponse.json({ ok: true })
}
