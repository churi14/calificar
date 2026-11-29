import { ImageResponse } from 'next/og'

/** Imagen de 1200×630 para compartir en WhatsApp y redes */
export function ogImage(title: string, subtitle: string) {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 90, background: 'linear-gradient(135deg, #7C3AED 0%, #4C1D95 100%)', color: 'white' }}>
        <div style={{ display: 'flex', fontSize: 38, opacity: 0.85, marginBottom: 28 }}>calificar.com.ar</div>
        <div style={{ display: 'flex', fontSize: 84, fontWeight: 700, lineHeight: 1.1, marginBottom: 32 }}>{title}</div>
        <div style={{ display: 'flex', fontSize: 38, opacity: 0.9, lineHeight: 1.35 }}>{subtitle}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  )
}
