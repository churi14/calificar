/**
 * Los tres planes de Calificar Puntos. Se guardan en la misma columna que los de sellos:
 * `starter` = Almacén (1 local), `pro` = Varios locales (hasta 3 y equipo) y `ultimate` = Caja integrada.
 * Una sola fuente para el panel, las APIs, el cobro y el home.
 */
import { canUse, type Feature } from '@/lib/plan-features'

export const POINTS_PRICES_ARS = { starter: 10000, pro: 25000, ultimate: 45000 } as const
export type PointsPlanId = keyof typeof POINTS_PRICES_ARS

export const POINTS_PLANS: { id: PointsPlanId; name: string; desc: string; features: string[] }[] = [
  {
    id: 'starter',
    name: 'Almacén',
    desc: 'Para un comercio de barrio.',
    features: [
      'Caja: sumar y canjear puntos por DNI',
      'Alta rápida: DNI y nombre',
      'Descuentos al cobrar',
      'Clientes, historial y exportar',
      'Aviso de cumpleaños para que le ofrezcas algo',
      'QR para que el cliente mire su saldo',
      '1 local',
    ],
  },
  {
    id: 'pro',
    name: 'Varios locales',
    desc: 'Para quien tiene más de un local o empleados.',
    features: [
      'Todo lo de Almacén',
      'Hasta 3 locales con sus clientes separados',
      'Los puntos se suman y se usan en cualquiera',
      'Cada empleado con su usuario',
      'Puntos dobles los días que elijas',
      'Reportes y aviso de quién dejó de venir',
    ],
  },
  {
    id: 'ultimate',
    name: 'Caja integrada',
    desc: 'Para cobrar desde el mismo sistema.',
    features: [
      'Todo lo de Varios locales',
      'Caja con productos, escáner y promos',
      'Registro de cada venta y cómo se pagó',
      'Gastos, retiros y cierre de caja por WhatsApp',
    ],
  },
]

/** ¿El plan incluye la función? Los programas de puntos tienen su propio reparto */
export function canUseFor(programType: string | null | undefined, plan: string | null | undefined, feature: Feature): boolean {
  if (programType !== 'points') return canUse(plan, feature)
  if (feature === 'points' || feature === 'export' || feature === 'birthday') return true
  if (feature === 'team') return ['pro', 'ultimate', 'gifted', 'trial'].includes((plan ?? 'trial').toLowerCase())
  if (feature === 'points_extras') return ['pro', 'ultimate', 'gifted', 'trial'].includes((plan ?? 'trial').toLowerCase())
  if (feature === 'till') return ['ultimate', 'gifted', 'trial'].includes((plan ?? 'trial').toLowerCase())
  return false
}
