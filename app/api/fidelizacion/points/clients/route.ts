/**
 * GET /api/fidelizacion/points/clients?program_id=…&branch=main|<id>|all   (dueño o equipo)
 *
 * Clientes de un programa de puntos, separados por local. Un cliente "es" de un local si compró o se
 * anotó ahí; el saldo de puntos es uno solo para todos. Un empleado de un local ve solo el suyo.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyProgramMember } from '@/lib/business-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const PAGE = 1000

/** Trae todas las filas, de a 1000 (el máximo por consulta) */
async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    const chunk = (data ?? []) as T[]
    rows.push(...chunk)
    if (chunk.length < PAGE) return rows
  }
}

type CardRow = { id: string; name: string | null; dni: string | null; phone: string | null; points: number | null; birth_date: string | null; created_at: string }
type TxRow = { card_id: string; branch_id: string | null; purchase_amount: number | null; created_at: string }

export async function GET(req: NextRequest) {
  const programId = req.nextUrl.searchParams.get('program_id')
  if (!programId) return NextResponse.json({ error: 'program_id requerido' }, { status: 400 })

  const access = await verifyProgramMember(req, programId)
  if (!access) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  // El empleado de un local no puede pedir los clientes de otro
  const scope = access.branchId ?? req.nextUrl.searchParams.get('branch') ?? 'all'

  try {
    const [cards, movements] = await Promise.all([
      all<CardRow>((from, to) => supabase
        .from('loyalty_cards')
        .select('id, name, dni, phone, points, birth_date, created_at')
        .eq('program_id', programId)
        .not('active', 'is', false)
        .order('created_at', { ascending: false })
        .range(from, to)),
      all<TxRow>((from, to) => supabase
        .from('loyalty_transactions')
        .select('card_id, branch_id, purchase_amount, created_at')
        .eq('program_id', programId)
        .eq('type', 'points')
        .order('created_at', { ascending: false })
        .range(from, to)),
    ])

    const inScope = (branch: string | null) => scope === 'all' || (branch ?? 'main') === scope
    const clients = cards.flatMap(card => {
      const mine = movements.filter(t => t.card_id === card.id)
      const here = mine.filter(t => inScope(t.branch_id))
      if (scope !== 'all' && here.length === 0) return []
      const purchases = here.filter(t => t.purchase_amount !== null)
      return [{
        ...card,
        points: Number(card.points ?? 0),
        purchases: purchases.length,
        spent: purchases.reduce((sum, t) => sum + Number(t.purchase_amount), 0),
        last_purchase: purchases[0]?.created_at ?? null,
        branches: [...new Set(mine.map(t => t.branch_id ?? 'main'))],
      }]
    })
    return NextResponse.json({ clients, scope })
  } catch (e) {
    console.error('[POINTS] No se pudo listar los clientes:', e)
    return NextResponse.json({ error: 'No se pudo cargar la lista de clientes.' }, { status: 500 })
  }
}
