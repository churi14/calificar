'use client'

import { useEffect, useRef, useState } from 'react'

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> }

interface ScanModalProps {
  /** Recibe el texto leído. Devuelve un mensaje de error, o null si era una tarjeta válida */
  onCode: (text: string) => string | null
  onClose: () => void
}

/**
 * Lee el QR de la tarjeta del cliente con la cámara. Los navegadores sin lector propio (iPhone,
 * entre otros) usan la cámara del celular, así que ahí se explica cómo hacerlo.
 */
export default function ScanModal({ onCode, onClose }: ScanModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const onCodeRef = useRef(onCode)
  onCodeRef.current = onCode
  const [message, setMessage] = useState('')
  const [manual, setManual] = useState(false)

  useEffect(() => {
    const Ctor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector
    if (!Ctor || !navigator.mediaDevices?.getUserMedia) { setManual(true); return }

    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false

    async function start() {
      try {
        const detector = new Ctor!({ formats: ['qr_code'] })
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        const video = videoRef.current
        if (stopped || !video) { stream.getTracks().forEach(t => t.stop()); return }
        video.srcObject = stream
        await video.play()

        const read = async () => {
          if (stopped) return
          const [code] = await detector.detect(video).catch(() => [])
          if (code) setMessage(onCodeRef.current(code.rawValue) ?? '')
          if (!stopped) timer = setTimeout(read, code ? 1500 : 250)
        }
        read()
      } catch {
        setManual(true)
      }
    }
    start()

    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach(t => t.stop())
    }
  }, [])

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center px-4"
      style={{ background: 'rgba(24,24,27,0.6)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div role="dialog" aria-label="Escanear un cliente" className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl">
        <h3 className="font-bold text-zinc-900 text-lg mb-2">Escanear un cliente</h3>
        {manual ? (
          <ol className="text-sm text-zinc-600 space-y-2 list-decimal pl-5">
            <li>Pedile al cliente que abra su tarjeta y muestre el QR.</li>
            <li>Abrí la cámara de tu celular y apuntá al QR.</li>
            <li>Tocá el link que aparece (con tu sesión iniciada en ese navegador).</li>
            <li>Si no te anda, usá “Sello rápido” y buscalo por teléfono.</li>
          </ol>
        ) : (
          <>
            <video ref={videoRef} muted playsInline className="w-full aspect-square object-cover rounded-xl bg-zinc-900" />
            <p className="text-sm text-zinc-500 mt-3 text-center">Apuntá al QR de la tarjeta del cliente.</p>
          </>
        )}
        {message && <p className="text-sm text-red-500 mt-2 text-center">{message}</p>}
        <button onClick={onClose} className="mt-5 w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold">
          Cerrar
        </button>
      </div>
    </div>
  )
}
