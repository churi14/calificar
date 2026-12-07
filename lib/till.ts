/** Caja integrada: lo que comparten la pantalla y el servidor. */
export const METHODS = { efectivo: 'Efectivo', qr: 'QR / Mercado Pago', point: 'Tarjeta (posnet)', transferencia: 'Transferencia' } as const
export type Method = keyof typeof METHODS
export const METHOD_KEYS = Object.keys(METHODS) as Method[]

export const PROMOS = [['', 'Sin'], ['10%', '10% off'], ['20%', '20% off'], ['30%', '30% off'], ['2x1', '2x1'], ['3x2', '3x2']] as const
export type Promo = (typeof PROMOS)[number][0]
export const isPromo = (v: unknown): v is Promo => PROMOS.some(p => p[0] === v)

/** Descuentos a toda la compra */
export const SALE_OFFS = [0, 5, 10, 15]

export type Product = { id: string; code: string | null; name: string; price: number; category: string; promo: Promo; fav: boolean }
export type Item = { name: string; price: number; qty: number; promo: Promo }
export type Sale = {
  id: string; created_at: string; method: Method; client_name: string | null
  total: number; discount: number; paid: number; voided_at: string | null
}
export type Expense = { id: string; created_at: string; concept: string; amount: number }

/** Precio de un renglón con su promo aplicada */
export const lineTotal = (i: Item) => {
  if (i.promo.endsWith('%')) return Math.round(i.price * i.qty * (100 - parseInt(i.promo, 10)) / 100)
  const free = i.promo === '2x1' ? Math.floor(i.qty / 2) : i.promo === '3x2' ? Math.floor(i.qty / 3) : 0
  return i.price * (i.qty - free)
}
