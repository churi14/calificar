/** Cumpleaños de clientes: solo importan el día y el mes (el año guardado puede ser de relleno) */

/** Días que faltan para el próximo cumpleaños (0 = hoy). null si no hay fecha */
export function daysUntilBirthday(birthDate?: string | null, today: Date = new Date()): number | null {
  if (!birthDate) return null
  const [, month, day] = birthDate.split('-').map(Number)
  if (!month || !day) return null
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const next = new Date(today.getFullYear(), month - 1, day)
  if (next < start) next.setFullYear(next.getFullYear() + 1)
  return Math.round((next.getTime() - start.getTime()) / 86_400_000)
}

export function birthdayLabel(birthDate: string): string {
  const [, month, day] = birthDate.split('-').map(Number)
  return `${day}/${month}`
}

/** Arma la fecha a guardar desde "día" y "mes" escritos a mano. null si no es una fecha real */
export function birthDateFrom(day: string, month: string): string | null {
  const d = Number(day), m = Number(month)
  // 2000 fue bisiesto: así el 29/2 vale
  const date = new Date(2000, m - 1, d)
  if (!d || !m || date.getMonth() !== m - 1 || date.getDate() !== d) return null
  return `2000-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}
