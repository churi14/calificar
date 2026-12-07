import type { Metadata } from 'next'
import FidelizacionLanding from './fidelizacion/page'
import { FIDELIZACION_TITLE, FIDELIZACION_DESCRIPTION, fidelizacionSocial } from '@/lib/og'

// El home de calificar.com.ar es Calificar Fidelización.
// La página anterior (reseñas, carteles y QR) vive en /servicios.
export const metadata: Metadata = {
  title: { absolute: FIDELIZACION_TITLE },
  description: FIDELIZACION_DESCRIPTION,
  ...fidelizacionSocial,
  alternates: { canonical: '/' },
}

export default FidelizacionLanding
