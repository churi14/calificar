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
