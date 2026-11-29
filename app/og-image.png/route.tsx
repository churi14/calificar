import { ogImage } from '@/lib/og-image'

export const dynamic = 'force-static'

export function GET() {
  return ogImage('Más reseñas de Google', 'Cartel NFC y QR para tu local.')
}
