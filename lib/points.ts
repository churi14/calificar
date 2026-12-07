/**
 * Puntos por compra: reglas y cuentas. Sin base de datos, para usar igual en el servidor (que es el que manda)
 * y en el panel (que muestra la cuenta antes de confirmar).
 *
 *  - Cada `spendStep` pesos pagados suman `pointsPerStep` puntos (los pesos que no completan un tramo no suman).
 *  - Cada `redeemPoints` puntos valen `redeemValue` pesos de descuento sobre el total de la compra.
 *  - Los puntos se ganan sobre lo que el cliente paga de verdad (total menos descuento).
 */
export interface PointsRules {
  enabled: boolean
  spendStep: number
  pointsPerStep: number
  redeemPoints: number
  redeemValue: number
}

export const DEFAULT_POINTS_RULES: PointsRules = {
  enabled: false,
  spendStep: 1000,
  pointsPerStep: 10,
  redeemPoints: 100,
  redeemValue: 500,
}

const posInt = (v: unknown, fallback: number) => {
  const n = Math.floor(Number(v))
  return Number.isFinite(n) && n > 0 ? n : fallback
}

/** Arma las reglas desde la fila de loyalty_programs (o desde lo que manda el panel) */
export function rulesFromRow(row?: Record<string, unknown> | null): PointsRules {
  const d = DEFAULT_POINTS_RULES
  return {
    enabled: !!row?.points_enabled,
    spendStep: posInt(row?.points_spend_step, d.spendStep),
    pointsPerStep: posInt(row?.points_per_step, d.pointsPerStep),
    redeemPoints: posInt(row?.points_redeem_points, d.redeemPoints),
    redeemValue: posInt(row?.points_redeem_value, d.redeemValue),
  }
}

export const cleanDni = (v: unknown) => String(v ?? '').replace(/\D/g, '')
/** DNI argentino: 7 u 8 dígitos */
export const isValidDni = (dni: string) => /^\d{7,8}$/.test(dni)

/** En un día de puntos dobles cada tramo suma el doble; el canje no cambia */
export const doubled = (r: PointsRules, on: boolean): PointsRules => on ? { ...r, pointsPerStep: r.pointsPerStep * 2 } : r

/** Puntos que suma un pago */
export function earnedPoints(amountPaid: number, r: PointsRules): number {
  if (!(amountPaid > 0)) return 0
  return Math.floor(amountPaid / r.spendStep) * r.pointsPerStep
}

/** Pesos de descuento que se pueden usar con un saldo de puntos (en pesos enteros) */
export function pesosAvailable(points: number, r: PointsRules): number {
  if (!(points > 0)) return 0
  return Math.floor((points * r.redeemValue) / r.redeemPoints)
}

/** Puntos que cuesta un descuento en pesos */
export function pointsForDiscount(pesos: number, r: PointsRules): number {
  if (!(pesos > 0)) return 0
  return Math.ceil((pesos * r.redeemPoints) / r.redeemValue)
}

/** Porcentaje de cada compra que vuelve al cliente como descuento (para que el dueño vea cuánto regala) */
export function cashbackPercent(r: PointsRules): number {
  return (r.pointsPerStep / r.spendStep) * (r.redeemValue / r.redeemPoints) * 100
}

export type SaleResult =
  | { ok: false; error: string }
  | {
      ok: true
      total: number
      discount: number
      toPay: number
      pointsUsed: number
      pointsEarned: number
      balanceAfter: number
    }

/** La cuenta completa de una venta: descuento usado, lo que hay que cobrar y cómo queda el saldo */
export function computeSale(input: { total: unknown; discount?: unknown; balance: number; rules: PointsRules }): SaleResult {
  const { rules } = input
  const balance = Number(input.balance) || 0
  const total = Math.round(Number(input.total) * 100) / 100
  if (!Number.isFinite(total) || total <= 0) return { ok: false, error: 'Ingresá el total de la compra.' }
  if (total > 100_000_000) return { ok: false, error: 'El total es demasiado alto.' }

  const discount = Math.floor(Number(input.discount ?? 0))
  if (!Number.isFinite(discount) || discount < 0) return { ok: false, error: 'El descuento no es válido.' }
  if (discount > total) return { ok: false, error: 'El descuento no puede ser mayor que el total de la compra.' }

  const pointsUsed = pointsForDiscount(discount, rules)
  if (pointsUsed > balance) return { ok: false, error: 'El cliente no tiene tantos puntos acumulados.' }

  const toPay = Math.round((total - discount) * 100) / 100
  const pointsEarned = earnedPoints(toPay, rules)
  return { ok: true, total, discount, toPay, pointsUsed, pointsEarned, balanceAfter: balance - pointsUsed + pointsEarned }
}
