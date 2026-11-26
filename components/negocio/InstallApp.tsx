'use client'

import { useEffect, useState } from 'react'

type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISSED = 'cal_install_dismissed'

/**
 * Aviso para instalar el panel como app. En Android y en la compu usa el instalador del navegador;
 * en iPhone no existe, así que explica los pasos. No aparece si ya se está usando como app.
 */
export default function InstallApp() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null)
  const [ios, setIos] = useState(false)
  const [hidden, setHidden] = useState(true)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/negocio-sw.js', { scope: '/negocio/' }).catch(() => {})
    }

    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true
    let dismissed = false
    try { dismissed = localStorage.getItem(DISMISSED) === '1' } catch {}
    if (standalone || dismissed) return

    setHidden(false)
    // iPadOS se presenta como Mac, por eso se mira también si es táctil
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent)
      || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1))

    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallEvent) }
    const onInstalled = () => setHidden(true)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  function dismiss() {
    setHidden(true)
    try { localStorage.setItem(DISMISSED, '1') } catch {}
  }

  async function install() {
    if (!prompt) return
    await prompt.prompt()
    const { outcome } = await prompt.userChoice
    setPrompt(null)
    if (outcome === 'accepted') setHidden(true)
  }

  if (hidden || (!prompt && !ios)) return null

  return (
    <div
      role="region"
      aria-label="Instalar la app"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-xl"
    >
      <img src="/icon-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl border border-gray-100" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-gray-900">Instalá Calificar en este dispositivo</p>
        <p className="text-xs text-gray-500">
          {prompt ? 'Entrás directo desde un ícono, sin buscar el link.' : 'Tocá Compartir y después “Agregar a inicio”.'}
        </p>
      </div>
      {prompt && (
        <button type="button" onClick={install} className="shrink-0 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-500">
          Instalar
        </button>
      )}
      <button type="button" onClick={dismiss} aria-label="Cerrar" className="shrink-0 px-1 text-lg leading-none text-gray-400 hover:text-gray-700">
        ×
      </button>
    </div>
  )
}
