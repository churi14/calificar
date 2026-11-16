// ── Shared types for the Fidelización dashboard ──────────────────────────────
// Extracted from app/negocio/fidelizacion/page.tsx as part of Fase 1 refactor.

export type Milestone = {
  at: number
  label: string
  coupon_prefix?: string
}

export type Program = {
  id: string
  name: string
  stamps_goal: number
  reward_description: string
  color_primary: string
  card_text_color: string | null
  card_background_url: string | null
  page_bg_color: string | null
  stamp_icon_no_bg: boolean | null
  logo_url: string | null
  app_icon_url: string | null
  stamp_icon_url: string | null
  milestones?: Milestone[]
  /** Rol de quien mira el panel: dueño o miembro del equipo (solo sellos, clientes y cupones) */
  role?: 'owner' | 'staff'
  /** Si el miembro del equipo está limitado a una sucursal */
  member_branch_id?: string | null
  /** Nombre que el dueño le puso a la sucursal principal (vacío = "Principal") */
  main_branch_name?: string | null
  /** Cómo atiende el negocio: local, sin_calle o delivery (null = sin elegir) */
  venue_type?: string | null
  /** 'stamps' (sellos, por defecto) o 'points' (puntos por compra): son dos programas distintos, no conviven */
  type?: string | null
  businesses?: { name: string; id: string }
}

export type Branch = {
  id: string
  name: string
  created_at?: string
}

export type Card = {
  id: string
  name: string
  phone: string
  stamps: number
  total_visits: number
  birth_date: string | null
  created_at: string
  dni?: string | null
  /** null = sin pedido, claimed = avisó que dejó la reseña, rewarded = ya tiene su sello */
  review_state?: string | null
}

export type Transaction = {
  id: string
  type: 'stamp' | 'reward'
  created_at: string
  loyalty_cards: { name: string }
  coupon_code: string | null
}

export type Stats = {
  total: number
  stampsToday: number
  rewardsTotal: number
}

export type PushLog = {
  id: string
  title: string
  body: string
  sent_to: number
  created_at: string
}

export type PushSubscriber = {
  id: string
  card_id: string
  name: string
  phone: string
  subscribed_at: string
}

export type NotifRecipient = {
  name: string
  phone: string
  ok: boolean
}

export type StampModalState = {
  cardId: string
  name: string
}

export type ViewType =
  | 'hoy'
  | 'sello-rapido'
  | 'tarjeta'
  | 'delivery'
  | 'puntos'
  | 'clientes'
  | 'cupones'
  | 'push'
  | 'proximidad'
  | 'cumple'
  | 'reactivacion'
  | 'insights'
  | 'reseñas'
  | 'referencias'
  | 'ruleta'
  | 'metricas'
  | 'dominio'
  | 'imprimir'
  | 'calculadora'
  | 'equipo'
  | 'perfil'
  | 'plan'
  | 'ayuda'
  | 'primeros-pasos'
