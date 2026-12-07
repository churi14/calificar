/**
 * /api/fidelizacion/points/sale  (dueño o equipo)
 * POST { program_id, card_id, total, discount?, branch_id? }
 *   Registra una compra: descuenta los puntos usados, suma los ganados sobre lo que el cliente paga
 *   y devuelve cuánto hay que cobrar. La cuenta se hace acá con las reglas guardadas: del navegador
 *   solo se toman el total y el descuento pedido.
 * GET  ?program_id=…  → últimos movimientos de puntos
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyProgramMember } from '@/lib/business-auth'
import { programCan, planRequiredBody } from '@/lib/program-plan'
import { resolveBranchId } from '@/lib/branches'
import { computeSale, doubled, pesosAvailable } from '@/lib/points'
import { getPointsRules, isDoubleToday } from '@/lib/points-server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(req: NextRequest) {
  const programId = req.nextUrl.searchParams.get('program_id')
  if (!programId) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  const access = await verifyProgramMember(req, programId)
  if (!access) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { data, error } = await supabase
    .from('loyalty_transactions')
    .select('id, amount, purchase_amount, discount_amount, created_at, loyalty_cards(name, dni)')
    .eq('program_id', programId)
    .eq('type', 'points')
    .or('amount.neq.0,purchase_amount.not.is.null')
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) return NextResponse.json({ movements: [] })
  return NextResponse.json({ movements: data ?? [] })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const { program_id: programId, card_id: cardId, total, discount, branch_id: rawBranchId } = body as {
    program_id?: string; card_id?: string; total?: unknown; discount?: unknown; branch_id?: string | null
  }
  if (!programId || !cardId) return NextResponse.json({ error: 'program_id y card_id requeridos' }, { status: 400 })

  const access = await verifyProgramMember(req, programId)
  if (!access) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!(await programCan(programId, 'points'))) {
    return NextResponse.json(planRequiredBody('Starter'), { status: 403 })
  }

  const { rules, available } = await getPointsRules(programId)
  if (!available) {
    return NextResponse.json({ error: 'Falta actualizar la base de datos (migración points_program.sql).' }, { status: 503 })
  }
  if (!rules.enabled) return NextResponse.json({ error: 'Los puntos por compra están apagados en este negocio.' }, { status: 400 })

  const { data: card } = await supabase
    .from('loyalty_cards')
    .select('id, name, points')
    .eq('id', cardId)
    .eq('program_id', programId)
    .eq('active', true)
    .maybeSingle()
  if (!card) return NextResponse.json({ error: 'Cliente no encontrado.' }, { status: 404 })

  const sale = computeSale({ total, discount, balance: Number(card.points ?? 0), rules: doubled(rules, await isDoubleToday(programId)) })
  if (!sale.ok) return NextResponse.json({ error: sale.error }, { status: 400 })

  // Un solo paso en la base: si entre que se buscó al cliente y se confirmó otro gastó los puntos, no pasa
  const { data: newBalance, error: rpcError } = await supabase.rpc('loyalty_points_sale', {
    p_card: cardId,
    p_use: sale.pointsUsed,
    p_earn: sale.pointsEarned,
  })
  if (rpcError) {
    console.error('[POINTS] Error en loyalty_points_sale:', rpcError)
    return NextResponse.json({ error: 'No se pudo registrar la compra. Falta actualizar la base de datos (migración points_program.sql).' }, { status: 503 })
  }
  if (newBalance === null || newBalance === undefined) {
    return NextResponse.json({ error: 'El saldo del cliente cambió. Buscalo de nuevo y repetí la compra.' }, { status: 409 })
  }

  const branchId = await resolveBranchId(supabase, programId, access.branchId ?? rawBranchId)
  const branchField = branchId ? { branch_id: branchId } : {}
  const rows: Record<string, unknown>[] = []
  if (sale.pointsUsed > 0) {
    rows.push({
      card_id: cardId, program_id: programId, type: 'points',
      amount: -sale.pointsUsed, discount_amount: sale.discount,
      note: 'Canje de puntos', registered_by: 'manual', ...branchField,
    })
  }
  // El monto cobrado va en una sola fila, así las ventas del día no se cuentan dos veces
  rows.push({
    card_id: cardId, program_id: programId, type: 'points',
    amount: sale.pointsEarned, purchase_amount: sale.toPay,
    note: 'Compra', registered_by: 'manual', ...branchField,
  })
  const { error: txError } = await supabase.from('loyalty_transactions').insert(rows)
  if (txError) console.error('[POINTS] La compra se aplicó pero no se guardó el historial:', txError)

  const balance = Number(newBalance)
  return NextResponse.json({
    ok: true,
    customer_name: card.name,
    total: sale.total,
    discount: sale.discount,
    to_pay: sale.toPay,
    points_used: sale.pointsUsed,
    points_earned: sale.pointsEarned,
    balance,
    available_pesos: pesosAvailable(balance, rules),
    history_saved: !txError,
  })
}
