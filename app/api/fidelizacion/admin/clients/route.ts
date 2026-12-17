import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyProgramOwner } from '@/lib/business-auth'
import { requireProgramAccess } from '@/lib/admin-auth'
import { updateLoyaltyObjectStamps } from '@/lib/wallet/google-wallet'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(req: NextRequest) {
  const program_id = req.nextUrl.searchParams.get('program_id')
  if (!program_id) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  const denied = await requireProgramAccess(req, program_id)
  if (denied) return denied

  const base = 'id, name, phone, stamps, total_visits, birth_date, created_at, dni'
  const load = (cols: string) => supabase
    .from('loyalty_cards')
    .select(cols)
    .eq('program_id', program_id)
    .not('active', 'is', false)
    .order('created_at', { ascending: false })

  // review_state existe una vez corrida la migración review_prompt.sql; sin ella la lista sigue andando
  let { data: cards, error } = await load(`${base}, review_state`)
  if (error) ({ data: cards, error } = await load(base))

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ cards })
}

export async function DELETE(req: NextRequest) {
  const card_id = req.nextUrl.searchParams.get('card_id')
  if (!card_id) return NextResponse.json({ error: 'card_id requerido' }, { status: 400 })

  // Verificar que la tarjeta pertenece a un programa del usuario
  const { data: card } = await supabase
    .from('loyalty_cards')
    .select('program_id')
    .eq('id', card_id)
    .single()

  if (!card) return NextResponse.json({ error: 'Tarjeta no encontrada' }, { status: 404 })

  const owner = await verifyProgramOwner(req, card.program_id)
  if (!owner) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  // Soft-delete: ocultar la tarjeta sin borrarla (el QR del cliente sigue funcionando)
  await supabase.from('loyalty_cards').update({ active: false }).eq('id', card_id)

  return NextResponse.json({ ok: true })
}

/**
 * PATCH { card_id, name, phone, dni?, stamps? }  (solo el dueño)
 * Corrige los datos de un cliente. Si cambian los sellos queda anotado en el historial.
 */
export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
  if (!body.card_id) return fail('card_id requerido')

  const { data: card } = await supabase
    .from('loyalty_cards')
    .select('id, program_id, stamps, phone, dni, wallet_object_id')
    .eq('id', body.card_id)
    .single()
  if (!card) return fail('Tarjeta no encontrada', 404)
  if (!(await verifyProgramOwner(req, card.program_id))) return fail('No autorizado', 401)

  const name = String(body.name ?? '').trim()
  const phone = String(body.phone ?? '').replace(/\D/g, '')
  const dni = String(body.dni ?? '').replace(/\D/g, '')
  if (!name || name.length > 80) return fail('Revisá el nombre.')
  if (phone && (phone.length < 8 || phone.length > 15)) return fail('Revisá el número de celular.')
  if (dni && !/^\d{7,8}$/.test(dni)) return fail('El DNI tiene que tener 7 u 8 números.')

  const { data: program } = await supabase.from('loyalty_programs').select('stamps_goal').eq('id', card.program_id).single()
  const goal = Number(program?.stamps_goal ?? 0)
  const stamps = body.stamps === undefined ? card.stamps : Number(body.stamps)
  // Con la tarjeta llena se entrega el premio al sellar: a mano no se puede llegar al total
  if (!Number.isInteger(stamps) || stamps < 0 || (goal && stamps >= goal)) return fail(`Los sellos van de 0 a ${goal - 1}.`)

  // El mismo celular en dos tarjetas haría que los sellos caigan en cualquiera de las dos
  if (phone && phone !== card.phone) {
    const { data: others } = await supabase.from('loyalty_cards').select('name, phone, active')
      .eq('program_id', card.program_id).neq('id', card.id)
    const last8 = phone.slice(-8)
    const same = (others ?? []).find(o => (o.phone ?? '').replace(/\D/g, '').slice(-8) === last8)
    if (same) return fail(same.active === false ? 'Ese celular es de un cliente eliminado.' : `Ese celular ya lo tiene ${same.name}.`, 409)
  }

  const { error } = await supabase.from('loyalty_cards')
    .update({ name, phone: phone || null, dni: dni || null, stamps, updated_at: new Date().toISOString() })
    .eq('id', card.id)
  if (error) return fail('No se pudo guardar.', 500)

  if (stamps !== card.stamps) {
    // Tipo 'promo' para que la corrección no cuente como un sello dado hoy
    const { error: txError } = await supabase.from('loyalty_transactions').insert({
      card_id: card.id, program_id: card.program_id, type: 'promo', amount: stamps - card.stamps,
      note: 'Corrección de sellos', registered_by: 'manual',
    })
    if (txError) console.error('[CLIENTES] Se corrigieron los sellos pero no se guardó el historial:', txError)
    if (card.wallet_object_id) {
      try { await updateLoyaltyObjectStamps(card.wallet_object_id, stamps, goal) } catch { /* no frena la corrección */ }
    }
  }
  return NextResponse.json({ ok: true })
}
