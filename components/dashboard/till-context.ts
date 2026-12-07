import { createContext, type ComponentType } from 'react'

/**
 * Lugar para la caja integrada (cobro y registro de ventas) dentro de Puntos.
 * La caja real está en components/dashboard/till; el proveedor solo lo usa la demo local para sumar secciones.
 */
export type TillBoxProps = {
  programId: string
  accessToken: string
  branchId: string | null
  local: string
  /** El equipo no anula ventas ni cambia precios */
  isOwner: boolean
  /** Para refrescar movimientos y clientes después de vender */
  onSale: () => void
}

export type Till = {
  /** La caja completa: productos, total, DNI y cobro */
  Box?: ComponentType<TillBoxProps>
  /** Ventas del día y cierre de caja */
  Records?: ComponentType<TillBoxProps>
  /** Lista de productos y precios */
  Products?: ComponentType<TillBoxProps>
  /** Secciones propias del plan, debajo de la caja */
  Extras?: ComponentType
}

export const TillContext = createContext<Till | null>(null)
