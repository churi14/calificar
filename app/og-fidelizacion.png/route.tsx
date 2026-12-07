import { ogImage } from '@/lib/og-image'

export const dynamic = 'force-static'

export function GET() {
  return ogImage('Tus clientes vuelven', 'Tarjeta de sellos digital para tu negocio. 14 días gratis.')
}
