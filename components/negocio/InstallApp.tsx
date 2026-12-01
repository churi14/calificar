'use client'

import { useEffect, useState } from 'react'

type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// El navegador avisa una sola vez, apenas carga la página: se guarda acá para que el botón
// del home lo use aunque aparezca después (el panel carga sus datos primero).
let saved: InstallEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach(fn => fn())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); saved = e as InstallEvent; notify() })
  window.addEventListener('appinstalled', () => { saved = null; notify() })
}

/** Deja listo el instalador del navegador. No muestra nada: el botón vive en el home del panel. */
export default function InstallApp() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/negocio-sw.js', { scope: '/negocio/' }).catch(() => {})
    }
  }, [])
  return null
}

/**
 * Botón para instalar el panel como app. En Android y en la compu usa el instalador del navegador;
 * en iPhone no existe, así que explica los pasos. No aparece si ya se está usando como app.
 */
export function InstallAppButton() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(saved)
  const [ios, setIos] = useState(false)
  const [standalone, setStandalone] = useState(true)

  useEffect(() => {
    setStandalone(
      window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    )
    // iPadOS se presenta como Mac, por eso se mira también si es táctil
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent)
      || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1))
    const sync = () => setPrompt(saved)
    listeners.add(sync)
    sync()
    return () => { listeners.delete(sync) }
  }, [])

  async function install() {
    if (!prompt) return
    await prompt.prompt()
    await prompt.userChoice
    saved = null
    notify()
  }

  if (standalone || (!prompt && !ios)) return null

  return (
    <div role="region" aria-label="Instalar la app" className="mb-5 flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <img src="/icon-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl border border-gray-100" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-gray-900 dark:text-white">Instalá Calificar en tu celular</p>
        <p className="text-xs text-gray-500">
          {prompt ? 'Entrás directo desde un ícono, sin buscar el link.' : 'Tocá Compartir y después “Agregar a inicio”.'}
        </p>
      </div>
      {prompt && (
        <button type="button" onClick={install} className="shrink-0 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-500">
          Instalar
        </button>
      )}
    </div>
  )
}
