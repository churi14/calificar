import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'admin') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  const serviceClient = createServiceClient()
  // Todos los códigos, de a 1000 (el máximo por consulta)
  const codes: unknown[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await serviceClient
      .from('qr_redirects')
      .select('code, business_name, google_url, activated, scan_count, created_at, activated_at, client_id, notes, buyer_name, buyer_phone, owner_id, label')
      .order('created_at', { ascending: false })
      .order('code')
      .range(from, from + 999)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    codes.push(...(data ?? []))
    if ((data?.length ?? 0) < 1000) break
  }

  return NextResponse.json({ codes })
}
