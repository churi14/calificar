/**
 * Puntos por compra, lado servidor: leer las reglas de un programa y registrar clientes por DNI.
 * Si la migración points_program.sql no se corrió, las reglas vuelven apagadas y nada se rompe.
 */
import { createClient } from '@supabase/supabase-js'
import { programCan } from '@/lib/program-plan'
import { DEFAULT_POINTS_RULES, cleanDni, isValidDni, rulesFromRow, type PointsRules } from '@/lib/points'

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const RULE_COLUMNS = 'points_enabled, points_spend_step, points_per_step, points_redeem_points, points_redeem_value'

/** Reglas del programa. `available` es false si falta correr la migración. */
export async function getPointsRules(programId: string): Promise<{ rules: PointsRules; available: boolean }> {
  const { data, error } = await admin.from('loyalty_programs').select(RULE_COLUMNS).eq('id', programId).maybeSingle()
  if (error) return { rules: DEFAULT_POINTS_RULES, available: false }
  return { rules: rulesFromRow(data as Record<string, unknown> | null), available: true }
}

export interface PointsCustomer {
  id: string
  name: string
  dni: string
  phone: string | null
  points: number
  birth_date: string | null
}

const toCustomer = (c: Record<string, unknown>): PointsCustomer => ({
  id: String(c.id),
  name: String(c.name ?? ''),
  dni: String(c.dni ?? ''),
  phone: (c.phone as string | null) ?? null,
  points: Number(c.points ?? 0),
  birth_date: (c.birth_date as string | null) ?? null,
})

/** Cliente activo de un programa por DNI (null si no está) */
export async function findCustomerByDni(programId: string, rawDni: unknown): Promise<PointsCustomer | null> {
  const dni = cleanDni(rawDni)
  if (!isValidDni(dni)) return null
  const { data } = await admin
    .from('loyalty_cards')
    .select('id, name, dni, phone, points, birth_date')
    .eq('program_id', programId)
    .eq('dni', dni)
    .eq('active', true)
    .order('created_at', { ascending: true })
    .limit(1)
  return data && data[0] ? toCustomer(data[0]) : null
}

function generateRefCode(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
  let code = ''
  for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)]
  return code
}

export type RegisterResult =
  | { ok: true; customer: PointsCustomer; already: boolean }
  | { ok: false; status: number; error: string }

/**
 * Registra un cliente para puntos. En la caja (`mergeByPhone`) alcanza con DNI y nombre: mucha gente de barrio
 * no tiene o no quiere dar el celular. Desde el QR público se piden además apellido y celular.
 * Si el DNI ya está, devuelve ese cliente. Si el celular ya tiene tarjeta (por los sellos), el negocio puede
 * sumarle el DNI a esa misma tarjeta (`mergeByPhone`) en vez de duplicar al cliente. Desde el QR público no:
 * cualquiera podría quedarse con la tarjeta de otro sabiendo su celular.
 */
export async function registerPointsCustomer(programId: string, input: {
  first_name?: unknown; last_name?: unknown; dni?: unknown; phone?: unknown; birth_date?: unknown
}, opts: { mergeByPhone: boolean }): Promise<RegisterResult> {
  const first = String(input.first_name ?? '').trim()
  const last = String(input.last_name ?? '').trim()
  const dni = cleanDni(input.dni)
  const phone = String(input.phone ?? '').replace(/\D/g, '')
  const birth = String(input.birth_date ?? '').trim()

  const atCounter = opts.mergeByPhone
  if (!first) return { ok: false, status: 400, error: 'Escribí el nombre del cliente.' }
  if (!atCounter && !last) return { ok: false, status: 400, error: 'Completá nombre y apellido.' }
  if (first.length > 60 || last.length > 60) return { ok: false, status: 400, error: 'El nombre es demasiado largo.' }
  if (!isValidDni(dni)) return { ok: false, status: 400, error: 'El DNI tiene que tener 7 u 8 números.' }
  if ((phone || !atCounter) && (phone.length < 8 || phone.length > 15)) return { ok: false, status: 400, error: 'Revisá el número de celular.' }
  if (birth && !/^\d{4}-\d{2}-\d{2}$/.test(birth)) return { ok: false, status: 400, error: 'La fecha de nacimiento no es válida.' }

  const name = [first, last].filter(Boolean).join(' ')

  const byDni = await findCustomerByDni(programId, dni)
  if (byDni) return { ok: true, customer: byDni, already: true }

  // ¿Ya tiene tarjeta con ese celular? (cliente de sellos): se completa esa tarjeta
  const { data: byPhone } = phone
    ? await admin
        .from('loyalty_cards')
        .select('id, name, dni, phone, points, birth_date, active')
        .eq('program_id', programId)
        .eq('phone', phone)
        .maybeSingle()
    : { data: null }

  if (byPhone) {
    const otherDni = cleanDni(byPhone.dni)
    if (otherDni && otherDni !== dni) {
      return { ok: false, status: 409, error: 'Ese celular ya está registrado con otro DNI.' }
    }
    if (!opts.mergeByPhone) {
      return { ok: false, status: 409, error: 'Ese celular ya tiene una tarjeta en este negocio. Pedí en el local que te sumen el DNI.' }
    }
    const { data: updated, error } = await admin
      .from('loyalty_cards')
      .update({ dni, name, active: true, ...(birth ? { birth_date: birth } : {}) })
      .eq('id', byPhone.id)
      .select('id, name, dni, phone, points, birth_date')
      .single()
    if (error || !updated) return { ok: false, status: 500, error: 'No se pudo guardar el cliente.' }
    return { ok: true, customer: toCustomer(updated), already: false }
  }

  const { data: card, error } = await admin
    .from('loyalty_cards')
    .insert({
      program_id: programId,
      phone: phone || null,
      name,
      dni,
      birth_date: birth || null,
      stamps: 0,
      points: 0,
      total_visits: 0,
      active: true,
      ref_code: generateRefCode(),
    })
    .select('id, name, dni, phone, points, birth_date')
    .single()
  if (error || !card) return { ok: false, status: 500, error: 'No se pudo registrar el cliente.' }
  return { ok: true, customer: toCustomer(card), already: false }
}

/** Días de puntos dobles (0 = domingo). `available` es false si falta correr points_double_days.sql */
export async function getDoubleDays(programId: string): Promise<{ days: number[]; available: boolean }> {
  const { data, error } = await admin.from('loyalty_programs').select('points_double_days').eq('id', programId).maybeSingle()
  if (error) return { days: [], available: false }
  return { days: ((data as { points_double_days?: number[] } | null)?.points_double_days ?? []).map(Number), available: true }
}

/** ¿Hoy (hora argentina) corresponde sumar doble? */
export async function isDoubleToday(programId: string): Promise<boolean> {
  const { days } = await getDoubleDays(programId)
  if (!days.includes(new Date(Date.now() - 3 * 3_600_000).getUTCDay())) return false
  return programCan(programId, 'points_extras')
}
