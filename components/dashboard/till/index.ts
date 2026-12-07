import { useContext } from 'react'
import { TillContext, type Till } from '@/components/dashboard/till-context'
import TillBox from './TillBox'
import TillRecords from './TillRecords'
import TillProducts from './TillProducts'
import { useProducts } from './shared'

const REAL: Till = { Box: TillBox, Records: TillRecords, Products: TillProducts }

/**
 * La caja aparece solo si el plan la incluye y la base ya está lista; si no, queda "Sumar puntos" como siempre.
 */
export function useTill(programId: string, accessToken: string): Till | null {
  const extra = useContext(TillContext)
  const { available } = useProducts(programId, accessToken)
  return available || extra ? { ...(available ? REAL : {}), ...extra } : null
}
