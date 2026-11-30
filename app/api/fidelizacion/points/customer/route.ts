/**
 * /api/fidelizacion/points/customer  (dueño o equipo)
 * GET  ?program_id=…&dni=…  → busca al cliente por DNI y devuelve su saldo
 * POST { program_id, first_name, dni, last_name?, phone?, birth_date?, branch_id? } → registra al cliente en el local
 * PATCH { program_id, card_id, birth_date } → carga el cumpleaños de un cliente que ya estaba
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { resolveBranchId } from '@/lib/branches'
import { verifyProgramMember } from '@/lib/business-auth'
import { programCan, planRequiredBody } from '@/lib/program-plan'
import { cleanDni, isValidDni, pesosAvailable } from '@/lib/points'
import { findCustomerByDni, getPointsRules, registerPointsCustomer } from '@/lib/points-server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(req: NextRequest) {
  const programId = req.nextUrl.searchParams.get('program_id')
  const dni = cleanDni(req.nextUrl.searchParams.get('dni'))
  if (!programId) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  const access = await verifyProgramMember(req, programId)
  if (!access) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!isValidDni(dni)) return NextResponse.json({ error: 'El DNI tiene que tener 7 u 8 números.' }, { status: 400 })

  const { rules } = await getPointsRules(programId)
  const customer = await findCustomerByDni(programId, dni)
  if (!customer) return NextResponse.json({ found: false })
  return NextResponse.json({ found: true, customer, available_pesos: pesosAvailable(customer.points, rules) })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const programId = body.program_id as string | undefined
  if (!programId) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  const access = await verifyProgramMember(req, programId)
  if (!access) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!(await programCan(programId, 'points'))) {
    return NextResponse.json(planRequiredBody('Starter'), { status: 403 })
  }

  const result = await registerPointsCustomer(programId, body, { mergeByPhone: true })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })

  // Queda anotado en qué local se registró, aunque todavía no haya comprado
  if (!result.already) {
    const branchId = await resolveBranchId(supabase, programId, access.branchId ?? body.branch_id)
    const { error } = await supabase.from('loyalty_transactions').insert({
      card_id: result.customer.id, program_id: programId, type: 'points', amount: 0,
      note: 'Alta', registered_by: 'manual', ...(branchId ? { branch_id: branchId } : {}),
    })
    if (error) console.error('[POINTS] No se guardó el local del alta:', error)
  }

  const { rules } = await getPointsRules(programId)
  return NextResponse.json({
    customer: result.customer,
    already: result.already,
    available_pesos: pesosAvailable(result.customer.points, rules),
  })
}

export async function PATCH(req: NextRequest) {
  const { program_id: programId, card_id: cardId, birth_date: birth } = await req.json().catch(() => ({}))
  if (!programId || !cardId) return NextResponse.json({ error: 'program_id y card_id requeridos' }, { status: 400 })
  if (!(await verifyProgramMember(req, programId))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (typeof birth !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birth)) {
    return NextResponse.json({ error: 'La fecha no es válida.' }, { status: 400 })
  }
  const { error } = await supabase.from('loyalty_cards').update({ birth_date: birth }).eq('id', cardId).eq('program_id', programId)
  if (error) return NextResponse.json({ error: 'No se pudo guardar.' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
