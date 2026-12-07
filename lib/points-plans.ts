/**
 * Los dos planes de Calificar Puntos. Se guardan en la misma columna que los de sellos:
 * `starter` = Almacén (1 local) y `pro` = Varios locales (hasta 3 y equipo).
 * Una sola fuente para el panel, las APIs, el cobro y el home.
 */
import { canUse, type Feature } from '@/lib/plan-features'

export const POINTS_PRICES_ARS = { starter: 10000, pro: 25000 } as const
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
    ],
  },
]

/** ¿El plan incluye la función? Los programas de puntos tienen su propio reparto */
export function canUseFor(programType: string | null | undefined, plan: string | null | undefined, feature: Feature): boolean {
  if (programType !== 'points') return canUse(plan, feature)
  if (feature === 'points' || feature === 'export' || feature === 'birthday') return true
  if (feature === 'team') return ['pro', 'ultimate', 'gifted', 'trial'].includes((plan ?? 'trial').toLowerCase())
  return false
}
