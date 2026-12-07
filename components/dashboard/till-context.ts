import { createContext, type ComponentType } from 'react'

/**
 * Lugar para la caja integrada (cobro y registro de ventas) dentro de Puntos.
 * Sin proveedor no cambia nada: hoy solo la usa la demo local.
 */
export type TillBoxProps = {
  programId: string
  accessToken: string
  branchId: string | null
  local: string
  /** Para refrescar movimientos y clientes después de vender */
  onSale: () => void
}

export type Till = {
  /** La caja completa: productos, total, DNI y cobro */
  Box?: ComponentType<TillBoxProps>
  /** Ventas del día y cierre de caja */
  Records?: ComponentType<{ local: string }>
  /** Secciones propias del plan, debajo de la caja */
  Extras?: ComponentType
}

export const TillContext = createContext<Till | null>(null)
