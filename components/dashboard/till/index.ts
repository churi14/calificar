import TillBox from './TillBox'
import TillRecords from './TillRecords'
import TillProducts from './TillProducts'
import { useProducts } from './shared'

const TILL = { Box: TillBox, Records: TillRecords, Products: TillProducts }

/** La caja aparece solo si el plan la incluye y la base ya está lista; si no, queda "Sumar puntos" como siempre */
export function useTill(programId: string, accessToken: string): typeof TILL | null {
  return useProducts(programId, accessToken).available ? TILL : null
}
