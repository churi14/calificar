import type { Metadata, Viewport } from 'next'
import InstallApp from '@/components/negocio/InstallApp'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  manifest: '/negocio-manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Calificar' },
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
}

export const viewport: Viewport = { themeColor: '#7C3AED' }

export default function NegocioLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <InstallApp />
    </>
  )
}
