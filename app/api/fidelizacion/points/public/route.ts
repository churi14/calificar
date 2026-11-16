/**
 * /api/fidelizacion/points/public  (sin login: lo usa el cliente desde el QR de puntos)
 * GET  ?program_id=…[&dni=…] → datos del negocio y sus reglas; con DNI, el saldo del cliente
 * POST { program_id, first_name, last_name, dni, phone, birth_date? } → el cliente se registra solo
 *
 * Con el DNI solo se devuelve el primer nombre y el saldo: nada de teléfono ni datos completos.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { canUse } from '@/lib/plan-features'
import { cleanDni, isValidDni, pesosAvailable, rulesFromRow } from '@/lib/points'
import { findCustomerByDni, registerPointsCustomer } from '@/lib/points-server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

/** Programa activo con puntos prendidos y un plan que los incluya (null si no corresponde mostrarlo) */
async function loadProgram(programId: string) {
  const { data, error } = await supabase
    .from('loyalty_programs')
    .select('id, type, color_primary, logo_url, points_enabled, points_spend_step, points_per_step, points_redeem_points, points_redeem_value, businesses(name, plan)')
    .eq('id', programId)
    .eq('active', true)
    .maybeSingle()
  if (error || !data) return null
  const raw = data.businesses as { name?: string; plan?: string | null } | { name?: string; plan?: string | null }[] | null
  const biz = Array.isArray(raw) ? raw[0] : raw
  const rules = rulesFromRow(data as Record<string, unknown>)
  // Solo los programas de puntos publican esta página: un programa de sellos no tiene puntos por compra
  if (data.type !== 'points' || !rules.enabled || !canUse(biz?.plan, 'points')) return null
  return {
    rules,
    business_name: biz?.name ?? 'Tu negocio',
    color: (data.color_primary as string) || '#7C3AED',
    logo_url: (data.logo_url as string | null) ?? null,
  }
}

const NOT_AVAILABLE = { error: 'Este negocio no tiene puntos por compra activos.' }
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? ''

export async function GET(req: NextRequest) {
  const programId = req.nextUrl.searchParams.get('program_id')
  if (!programId) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  const program = await loadProgram(programId)
  if (!program) return NextResponse.json(NOT_AVAILABLE, { status: 404 })

  const rawDni = req.nextUrl.searchParams.get('dni')
  if (rawDni === null) return NextResponse.json({ program })

  const dni = cleanDni(rawDni)
  if (!isValidDni(dni)) return NextResponse.json({ error: 'El DNI tiene que tener 7 u 8 números.' }, { status: 400 })

  const customer = await findCustomerByDni(programId, dni)
  if (!customer) return NextResponse.json({ program, found: false })
  return NextResponse.json({
    program,
    found: true,
    first_name: firstName(customer.name),
    points: customer.points,
    available_pesos: pesosAvailable(customer.points, program.rules),
  })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const programId = body.program_id as string | undefined
  if (!programId) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  const program = await loadProgram(programId)
  if (!program) return NextResponse.json(NOT_AVAILABLE, { status: 404 })

  const result = await registerPointsCustomer(programId, body, { mergeByPhone: false })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })

  return NextResponse.json({
    ok: true,
    already: result.already,
    first_name: firstName(result.customer.name),
    points: result.customer.points,
    available_pesos: pesosAvailable(result.customer.points, program.rules),
  })
}
