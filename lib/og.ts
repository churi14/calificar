/** Datos que ven WhatsApp y las redes al compartir un link de Calificar Fidelización */
export const FIDELIZACION_TITLE = 'Calificar Fidelización · Tarjeta de sellos digital para tu negocio'
export const FIDELIZACION_DESCRIPTION = 'Reemplazá las tarjetitas de papel por una tarjeta digital en el celular de tus clientes. Sellos, premios y avisos automáticos. 14 días gratis.'

const image = { url: '/og-fidelizacion.png', width: 1200, height: 630, alt: 'Calificar Fidelización' }

export const fidelizacionSocial = {
  openGraph: {
    type: 'website' as const,
    locale: 'es_AR',
    siteName: 'Calificar',
    title: FIDELIZACION_TITLE,
    description: FIDELIZACION_DESCRIPTION,
    images: [image],
  },
  twitter: {
    card: 'summary_large_image' as const,
    title: FIDELIZACION_TITLE,
    description: FIDELIZACION_DESCRIPTION,
    images: [image.url],
  },
}
