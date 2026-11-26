import { programCan, planRequiredBody } from '@/lib/program-plan'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyProgramOwner } from '@/lib/business-auth'
import { createOrUpdateLoyaltyClass } from '@/lib/wallet/google-wallet'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 })

  const { data: program, error } = await supabase
    .from('loyalty_programs')
    .select('*, businesses(name, whatsapp_number)')
    .eq('id', id)
    .eq('active', true)
    .single()

  if (error || !program) return NextResponse.json({ error: 'Programa no encontrado' }, { status: 404 })

  // El formulario de alta solo promete regalo de cumpleaños si el negocio lo tiene andando
  const { data: bday } = await supabase.from('birthday_campaigns').select('enabled').eq('program_id', id).maybeSingle()
  const birthday_active = !!bday?.enabled && (await programCan(id, 'birthday'))

  return NextResponse.json({ program: { ...program, birthday_active } })
}

export async function PATCH(req: NextRequest) {
  const body = await req.json()
  const { program_id, milestones, sync_wallet, stamps_goal, reward_description, color_primary, card_text_color, card_background_url, stamp_icon_url, app_icon_url, page_bg_color, stamp_icon_no_bg } = body
  if (!program_id) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  // Verificar que el usuario es dueño del programa
  const owner = await verifyProgramOwner(req, program_id)
  if (!owner) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  // Actualizar milestones si se enviaron
  if (milestones !== undefined && Array.isArray(milestones) && milestones.length > 0 && !(await programCan(program_id, 'milestones'))) {
    return NextResponse.json(planRequiredBody('Pro'), { status: 403 })
  }
  if (milestones !== undefined) {
    const { error } = await supabase
      .from('loyalty_programs')
      .update({ milestones })
      .eq('id', program_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Actualizar premio final si se enviaron
  if (stamps_goal !== undefined || reward_description !== undefined) {
    const updates: Record<string, unknown> = {}
    if (stamps_goal !== undefined) updates.stamps_goal = Number(stamps_goal)
    if (reward_description !== undefined) updates.reward_description = reward_description
    const { error } = await supabase
      .from('loyalty_programs')
      .update(updates)
      .eq('id', program_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Actualizar diseño de tarjeta (color, texto, imágenes)
  if (color_primary !== undefined || card_text_color !== undefined || card_background_url !== undefined || stamp_icon_url !== undefined || app_icon_url !== undefined || page_bg_color !== undefined || stamp_icon_no_bg !== undefined) {
    const updates: Record<string, unknown> = {}
    if (color_primary !== undefined) updates.color_primary = color_primary
    if (card_text_color !== undefined) updates.card_text_color = card_text_color
    if (card_background_url !== undefined) updates.card_background_url = card_background_url
    if (stamp_icon_url !== undefined) updates.stamp_icon_url = stamp_icon_url
    if (app_icon_url !== undefined) updates.app_icon_url = app_icon_url
    if (page_bg_color !== undefined) updates.page_bg_color = page_bg_color
    if (stamp_icon_no_bg !== undefined) updates.stamp_icon_no_bg = stamp_icon_no_bg
    const { error } = await supabase
      .from('loyalty_programs')
      .update(updates)
      .eq('id', program_id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Sincronizar clase en Google Wallet si se pide
  if (sync_wallet) {
    const { data: program } = await supabase
      .from('loyalty_programs')
      .select('*, businesses(name)')
      .eq('id', program_id)
      .single()

    if (program) {
      try {
        await createOrUpdateLoyaltyClass({
          classId: program.id,
          programName: program.name,
          issuerName: (program.businesses as { name: string })?.name ?? program.name,
          logoUrl: program.logo_url ?? `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://calificar.com.ar'}/logo-wallet.png`,
          hexBgColor: program.color_primary ?? '#7C3AED',
          stampsGoal: program.stamps_goal,
          rewardDescription: program.reward_description,
        })
        return NextResponse.json({ ok: true, wallet_synced: true })
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        return NextResponse.json({ ok: true, wallet_synced: false, wallet_error: msg })
      }
    }
  }

  return NextResponse.json({ ok: true })
}
