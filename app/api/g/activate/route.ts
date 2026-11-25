import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { safeDestination, BAD_DESTINATION } from '@/lib/safe-url'

const ALREADY = 'Este código ya está activado. Si es tuyo, cambiá el link desde tu panel o escribinos.'

/**
 * Activa un cartel que todavía no tiene destino. Se puede sin cuenta, pero nunca pisa un QR ya activado:
 * eso solo lo cambia su dueño (/api/qr/update-url) o el admin.
 */
export async function POST(req: NextRequest) {
  const { code, business_name, google_url } = await req.json().catch(() => ({}))

  if (typeof code !== 'string' || typeof business_name !== 'string' || !code || !business_name.trim() || !google_url) {
    return NextResponse.json({ error: 'Faltan datos.' }, { status: 400 })
  }
  const destination = safeDestination(google_url)
  if (!destination) return NextResponse.json({ error: BAD_DESTINATION }, { status: 400 })

  // El dueño sale de la sesión: lo que mande el navegador no se toma en cuenta
  const { data: { user } } = await (await createClient()).auth.getUser()

  const supabase = createServiceClient()
  const { data: existing } = await supabase
    .from('qr_redirects')
    .select('activated, google_url, owner_id')
    .eq('code', code.toUpperCase())
    .single()

  if (!existing) return NextResponse.json({ error: 'Código inválido.' }, { status: 404 })
  if (existing.activated && existing.google_url) return NextResponse.json({ error: ALREADY }, { status: 403 })
  // Un QR creado desde una cuenta y todavía sin link solo lo completa esa cuenta
  if (existing.owner_id && existing.owner_id !== user?.id) return NextResponse.json({ error: ALREADY }, { status: 403 })

  const updatePayload: Record<string, unknown> = {
    business_name: business_name.trim().slice(0, 120),
    google_url: destination,
    activated: true,
    activated_at: new Date().toISOString(),
  }
  if (user) updatePayload.owner_id = user.id

  // La condición va también en el update, por si dos activan a la vez
  const { data: updated, error } = await supabase
    .from('qr_redirects')
    .update(updatePayload)
    .eq('code', code.toUpperCase())
    .or('activated.is.null,activated.eq.false,google_url.is.null')
    .select('code')

  if (error) return NextResponse.json({ error: 'Error al guardar.' }, { status: 500 })
  if (!updated?.length) return NextResponse.json({ error: ALREADY }, { status: 403 })

  return NextResponse.json({ ok: true })
}
