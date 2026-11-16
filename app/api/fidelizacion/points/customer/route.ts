/**
 * /api/fidelizacion/points/customer  (dueño o equipo)
 * GET  ?program_id=…&dni=…  → busca al cliente por DNI y devuelve su saldo
 * POST { program_id, first_name, last_name, dni, phone, birth_date? } → registra al cliente en el local
 */
import { NextRequest, NextResponse } from 'next/server'
import { verifyProgramMember } from '@/lib/business-auth'
import { programCan, planRequiredBody } from '@/lib/program-plan'
import { cleanDni, isValidDni, pesosAvailable } from '@/lib/points'
import { findCustomerByDni, getPointsRules, registerPointsCustomer } from '@/lib/points-server'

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

  const { rules } = await getPointsRules(programId)
  return NextResponse.json({
    customer: result.customer,
    already: result.already,
    available_pesos: pesosAvailable(result.customer.points, rules),
  })
}
