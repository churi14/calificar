/** Caja integrada, lado servidor: quién puede usarla y en qué local está. */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyProgramMember } from '@/lib/business-auth'
import { programCan, planRequiredBody } from '@/lib/program-plan'
import { resolveBranchId } from '@/lib/branches'

export const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

/** Dueño o equipo, con un plan que incluya la caja. El empleado de un local solo opera ese local. */
export async function tillAccess(req: NextRequest, programId: unknown, branch: unknown) {
  if (typeof programId !== 'string' || !programId) return { response: fail('program_id requerido') }
  const access = await verifyProgramMember(req, programId)
  if (!access) return { response: fail('No autorizado', 401) }
  if (!(await programCan(programId, 'till'))) return { response: NextResponse.json(planRequiredBody('Caja integrada'), { status: 403 }) }
  const branchId = await resolveBranchId(db, programId, access.branchId ?? branch)
  return { programId, branchId, userId: access.userId, owner: access.role === 'owner' }
}
