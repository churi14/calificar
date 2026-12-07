/**
 * /api/fidelizacion/points/settings
 * GET  ?program_id=…  → reglas de puntos por compra (dueño o equipo)
 * POST { program_id, enabled?, spend_step?, points_per_step?, redeem_points?, redeem_value? } → guarda (solo el dueño)
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyProgramMember, verifyProgramOwner } from '@/lib/business-auth'
import { programCan, planRequiredBody } from '@/lib/program-plan'
import { getPointsRules, isDoubleToday } from '@/lib/points-server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const MIGRATION_MSG = 'Todavía no se pueden usar los puntos: falta actualizar la base de datos (migración points_program.sql).'

export async function GET(req: NextRequest) {
  const programId = req.nextUrl.searchParams.get('program_id')
  if (!programId) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  const access = await verifyProgramMember(req, programId)
  if (!access) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { rules, available } = await getPointsRules(programId)
  return NextResponse.json({ rules, available, plan_ok: await programCan(programId, 'points'), double_today: await isDoubleToday(programId) })
}

/** Entero positivo dentro de un rango razonable, o null si no sirve */
function intIn(v: unknown, min: number, max: number): number | null {
  const n = Number(v)
  return Number.isInteger(n) && n >= min && n <= max ? n : null
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const programId = body.program_id as string | undefined
  if (!programId) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  const owner = await verifyProgramOwner(req, programId)
  if (!owner) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!(await programCan(programId, 'points'))) {
    return NextResponse.json(planRequiredBody('Starter'), { status: 403 })
  }

  const update: Record<string, unknown> = {}
  if (body.enabled !== undefined) update.points_enabled = !!body.enabled

  const fields: [string, string, number, number][] = [
    ['spend_step', 'points_spend_step', 1, 10_000_000],
    ['points_per_step', 'points_per_step', 1, 1_000_000],
    ['redeem_points', 'points_redeem_points', 1, 10_000_000],
    ['redeem_value', 'points_redeem_value', 1, 10_000_000],
  ]
  for (const [key, column, min, max] of fields) {
    if (body[key] === undefined) continue
    const n = intIn(body[key], min, max)
    if (n === null) return NextResponse.json({ error: 'Los valores tienen que ser números enteros mayores que cero.' }, { status: 400 })
    update[column] = n
  }
  if (Object.keys(update).length === 0) return NextResponse.json({ error: 'Nada para guardar' }, { status: 400 })

  const { error } = await supabase.from('loyalty_programs').update(update).eq('id', programId)
  if (error) return NextResponse.json({ error: MIGRATION_MSG }, { status: 503 })

  const { rules, available } = await getPointsRules(programId)
  return NextResponse.json({ ok: true, rules, available })
}
