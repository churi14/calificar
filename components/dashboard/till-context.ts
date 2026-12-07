import { createContext, type ComponentType } from 'react'

/**
 * Lugar para la caja integrada (cobro y registro de ventas) dentro de Puntos.
 * Sin proveedor no cambia nada: hoy solo la usa la demo local.
 */
export type PayProps = {
  total: number
  discount: number
  toPay: number
  cardId: string | null
  client: string | null
  earned: number
  used: number
  local: string
  disabled?: boolean
  onConfirm: () => void | Promise<void>
}

export type Till = {
  /** Medios de pago y botón de cobrar */
  Pay: ComponentType<PayProps>
  /** Venta a alguien que no da el DNI */
  Quick: ComponentType<{ local: string }>
  /** Ventas del día y cierre de caja */
  Records: ComponentType<{ local: string }>
}

export const TillContext = createContext<Till | null>(null)
