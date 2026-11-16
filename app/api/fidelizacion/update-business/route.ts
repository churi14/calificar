/**
 * POST /api/fidelizacion/update-business
 * Permite al dueño de un negocio actualizar sus datos (nombre, whatsapp, etc.)
 * Verifica que el usuario autenticado sea dueño del programa/negocio.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyProgramOwner } from '@/lib/business-auth'
import { isVenueType } from '@/lib/venue-type'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { program_id, whatsapp_number, business_name, venue_type, program_type } = body

    if (!program_id) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

    // Verificar que el usuario es dueño
    const owner = await verifyProgramOwner(req, program_id)
    if (!owner) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    // Tipo de programa: sellos o puntos por compra. No borra nada: solo cambia qué secciones se muestran.
    if (program_type !== undefined) {
      if (program_type !== 'stamps' && program_type !== 'points') {
        return NextResponse.json({ error: 'Tipo de programa inválido' }, { status: 400 })
      }
      const { error: tErr } = await supabase.from('loyalty_programs').update({ type: program_type }).eq('id', program_id)
      if (tErr) return NextResponse.json({ error: 'No se pudo cambiar el tipo de programa.' }, { status: 500 })
      // Al pasar a puntos se prenden con las reglas que ya tenía (si todavía no se corrió points_program.sql, se ignora)
      if (program_type === 'points') await supabase.from('loyalty_programs').update({ points_enabled: true }).eq('id', program_id)
    }

    // Tipo de local: vive en el programa, no en el negocio (el rubro del negocio define los precios)
    if (venue_type !== undefined) {
      if (!isVenueType(venue_type)) return NextResponse.json({ error: 'Tipo de local inválido' }, { status: 400 })
      const { error: vErr } = await supabase.from('loyalty_programs').update({ venue_type }).eq('id', program_id)
      if (vErr) {
        return NextResponse.json({ error: 'Todavía no se puede guardar el tipo de local: falta actualizar la base de datos (migración venue_type.sql).' }, { status: 503 })
      }
    }

    // Obtener el business_id del programa
    const { data: program } = await supabase
      .from('loyalty_programs')
      .select('business_id')
      .eq('id', program_id)
      .single()

    if (!program) return NextResponse.json({ error: 'Programa no encontrado' }, { status: 404 })

    const update: Record<string, unknown> = {}
    if (business_name !== undefined) update.name = business_name
    if (whatsapp_number !== undefined) update.whatsapp_number = whatsapp_number.replace(/\D/g, '') || null

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ ok: true })
    }

    const { error } = await supabase
      .from('businesses')
      .update(update)
      .eq('id', program.business_id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Error en /api/fidelizacion/update-business:', err)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
