'use client'

import { useState } from 'react'
import Link from 'next/link'

const WA_NUM = '5491123867934'
const FREE_SHIPPING = 100000

type Variant = { label: string; price: number }

type Product = {
  id: number; name: string; sub: string; price: number
  desc: string; feats: string[]; ideal: string
  emoji: string; images?: string[]; variants?: Variant[]; note?: string
}

const PRODUCTS: Product[] = [
  {
    id: 1, emoji: '🪧', name: 'Cartel de Mostrador',
    sub: 'PVC 3mm o Acrílico · A5 (15×21cm)',
    images: [
      '/screenshots/cartel-mostrador-1.jpg',
      '/screenshots/cartel-mostrador-2.jpg',
      '/screenshots/cartel-mostrador-3.jpg',
    ],
    desc: 'El que va al lado de la caja. Formato A5, diseño en 3 franjas: tu logo arriba, ícono NFC en el centro, QR abajo. Chip NFC + QR dinámico configurado.',
    feats: ['Formato A5 (15×21 cm)', 'NFC + QR Dinámico', 'Configuración incluida'],
    ideal: 'Zona de caja, mostrador, recepción',
    price: 24500,
    variants: [
      { label: 'PVC 3mm', price: 24500 },
      { label: 'Acrílico', price: 28000 },
    ],
  },
  {
    id: 2, emoji: '🔲', name: 'Cartel de Mesa',
    sub: 'PVC o Acrílico · A6 (10×15cm)',
    images: ['/screenshots/cartel-mesa.png'],
    desc: 'Display tipo L o T con chip NFC y QR. No estorba en las mesas. El cliente apoya el celu o escanea y listo.',
    feats: ['Formato A6 (10×15 cm)', 'NFC + QR Dinámico', 'Configuración incluida'],
    ideal: 'Mesas de cafeterías, restaurantes y bares',
    price: 22000,
    variants: [
      { label: 'PVC', price: 22000 },
      { label: 'Acrílico', price: 25500 },
    ],
  },
  {
    id: 3, emoji: '⬡', name: 'Sticker de Mesa/Barra',
    sub: 'PVC, Acrílico o Metal · 9×5 cm',
    images: ['/screenshots/sticker-mesa.jpg'],
    desc: 'Stickers de 9×5cm que van fijos en la mesa o barra. No los pueden tirar ni caen. Resistentes al agua y lavandina. QR + NFC integrado.',
    feats: ['9×5 cm', 'QR + NFC integrado', 'Resistente al agua y lavandina', 'Configuración incluida'],
    ideal: 'Mesas fijas, barras, mostradores',
    price: 18500,
    variants: [
      { label: 'PVC', price: 18500 },
      { label: 'Acrílico', price: 21000 },
      { label: 'Metal', price: 24000 },
    ],
  },
  {
    id: 4, emoji: '💳', name: 'Tarjeta para Mozos',
    sub: 'Por unidad · 8.6×5.4 cm',
    images: [
      '/screenshots/tarjeta-mozo-1.jpg',
      '/screenshots/tarjeta-mozo-2.jpg',
      '/screenshots/tarjeta-personal-1.jpg',
      '/screenshots/tarjeta-personal-2.jpg',
      '/screenshots/tarjeta-mozos.png',
    ],
    desc: 'Tamaño tarjeta de crédito. El mozo la lleva en el delantal. Al traer la cuenta dice "¿Me dejás una reseña?" y la acerca al celu.',
    feats: ['86×54mm (credit card)', 'QR + NFC integrado', 'Configuración incluida'],
    ideal: 'Mozos y vendedores, cobro en mesa',
    price: 14500,
  },
  {
    id: 5, emoji: '🖼️', name: 'Cartel de Pared',
    sub: 'Alta visibilidad · 30×20 cm',
    desc: 'Cartel grande para colgar. Interior o exterior. Visible desde lejos. Ideal para locales con mucho flujo donde querés que todos lo vean al entrar.',
    feats: ['30×20 cm', 'QR + NFC', 'Interior o exterior', 'Configuración incluida'],
    ideal: 'Locales con alta afluencia, entradas, cajas',
    note: 'La medida puede variar, el precio corresponde a la medida indicada.',
    price: 29500,
  },
]

function fmt(n: number) { return '$' + n.toLocaleString('es-AR') }

type CartItem = { product: Product; qty: number; variantLabel?: string; variantPrice: number }

// ─── Subcomponente ProductCard con estado local de variante ───────────────────
function isPVC(label: string | undefined) {
  if (!label) return true // sin variante = precio normal
  return label.toLowerCase().includes('pvc')
}

function ProductCard({ p, onAdd, onDetail }: {
  p: Product
  onAdd: (p: Product, variantLabel: string | undefined, variantPrice: number) => void
  onDetail: (p: Product, variantIdx: number) => void
}) {
  const [variantIdx, setVariantIdx] = useState(0)
  const currentVariant = p.variants?.[variantIdx]
  const price = currentVariant?.price ?? p.price
  const consultar = currentVariant ? !isPVC(currentVariant.label) : false

  const waConsultar = `https://wa.me/${WA_NUM}?text=${encodeURIComponent(`Hola! Quiero consultar el precio del ${p.name} en ${currentVariant?.label ?? ''}.`)}`

  return (
    <div className="rounded-[2rem] overflow-hidden hover:-translate-y-2 transition-all duration-300 group flex flex-col" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)' }}>

      {/* Imagen */}
      <div className="h-48 flex items-center justify-center relative cursor-pointer overflow-hidden" style={{ background: 'rgba(124,58,237,0.08)' }}
        onClick={() => onDetail(p, variantIdx)}>
        {p.images?.[0] ? (
          <img src={p.images[0]} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
        ) : (
          <span className="text-7xl group-hover:scale-110 transition-transform duration-300">{p.emoji}</span>
        )}
        {p.images && p.images.length > 1 && (
          <div className="absolute bottom-2 right-2 bg-black/50 text-white text-xs px-2 py-0.5 rounded-full">
            {p.images.length} fotos
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-6 flex flex-col flex-1">
        <h3 className="font-display font-bold text-white text-lg mb-1">{p.name}</h3>
        <p className="text-sm text-slate-400 mb-4">{p.sub}</p>

        <div className="mt-auto">
          {/* Selector de material */}
          {p.variants && p.variants.length > 0 && (
            <div className="flex gap-1.5 mb-3 flex-wrap">
              {p.variants.map((v, i) => (
                <button key={v.label} onClick={() => setVariantIdx(i)}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-all ${
                    i === variantIdx
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  style={i !== variantIdx ? { background: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.12)' } : {}}>
                  {v.label}
                </button>
              ))}
            </div>
          )}

          {consultar ? (
            <p className="text-2xl font-black text-white mb-4">Consultar</p>
          ) : (
            <>
              <p className="text-xs text-slate-500 mb-0.5">Desde</p>
              <p className="text-2xl font-black text-white mb-4">{fmt(price)}</p>
            </>
          )}

          {p.note && (
            <p className="text-xs text-slate-500 italic mb-3 leading-relaxed">{p.note}</p>
          )}

          {consultar ? (
            <a href={waConsultar} target="_blank"
              className="w-full bg-violet-600 hover:bg-violet-500 text-white font-semibold py-3.5 rounded-full text-sm transition-colors shadow-md flex items-center justify-center gap-2">
              Consultar precio
            </a>
          ) : (
            <button onClick={() => onAdd(p, currentVariant?.label, price)}
              className="w-full bg-violet-600 hover:bg-violet-500 text-white font-semibold py-3.5 rounded-full text-sm transition-colors shadow-md shadow-violet-900/40">
              Agregar al carrito
            </button>
          )}
          <button onClick={() => onDetail(p, variantIdx)}
            className="w-full mt-2 text-sm font-medium text-slate-500 hover:text-white py-2 transition-colors">
            Ver detalles
          </button>
        </div>
      </div>
    </div>
  )
}
// ─────────────────────────────────────────────────────────────────────────────

export default function TiendaPage() {
  const [cart, setCart]         = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [modal,          setModal]          = useState<Product | null>(null)
  const [modalVariantIdx, setModalVariantIdx] = useState(0)
  const [modalImgIdx,    setModalImgIdx]    = useState(0)
  const [lightbox,       setLightbox]       = useState<string | null>(null)

  const total    = cart.reduce((s, i) => s + i.variantPrice * i.qty, 0)
  const cartQty  = cart.reduce((s, i) => s + i.qty, 0)
  const shipping = Math.min(total / FREE_SHIPPING * 100, 100)

  function addToCart(p: Product, variantLabel: string | undefined, variantPrice: number) {
    setCart(c => {
      const key = `${p.id}-${variantLabel ?? ''}`
      const exists = c.find(i => `${i.product.id}-${i.variantLabel ?? ''}` === key)
      if (exists) return c.map(i => `${i.product.id}-${i.variantLabel ?? ''}` === key ? { ...i, qty: i.qty + 1 } : i)
      return [...c, { product: p, qty: 1, variantLabel, variantPrice }]
    })
    setCartOpen(true)
  }

  function removeFromCart(key: string) {
    setCart(c => c.filter(i => `${i.product.id}-${i.variantLabel ?? ''}` !== key))
  }

  function updateQty(key: string, qty: number) {
    if (qty < 1) { removeFromCart(key); return }
    setCart(c => c.map(i => `${i.product.id}-${i.variantLabel ?? ''}` === key ? { ...i, qty } : i))
  }

  function checkout() {
    const lines = cart.map(i => {
      const variant = i.variantLabel ? ` (${i.variantLabel})` : ''
      return `• ${i.product.name}${variant} ×${i.qty} = ${fmt(i.variantPrice * i.qty)}`
    }).join('\n')
    const msg = encodeURIComponent(`Hola! Quiero hacer este pedido:\n\n${lines}\n\nTOTAL: ${fmt(total)}\n(El envío lo coordinamos aparte)`)
    window.open(`https://wa.me/${WA_NUM}?text=${msg}`, '_blank')
  }

  return (
    <div className="min-h-screen text-white" style={{ background: '#070A14' }}>

      <style>{`@keyframes ticker{from{transform:translateX(0)}to{transform:translateX(-50%)}}`}</style>

      {/* NAV */}
      <nav className="sticky top-0 z-40 border-b" style={{ background: 'rgba(7,10,20,0.95)', backdropFilter: 'blur(20px)', borderColor: 'rgba(255,255,255,0.08)' }}>
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between gap-4">
          <Link href="/" className="font-display font-extrabold text-2xl text-white flex items-center gap-2 flex-shrink-0">
            <img src="/logo.svg" alt="Calificar" className="h-7 w-auto" /><span className="font-extrabold text-xl text-white">Calificar</span></Link>
          <div className="hidden md:flex items-center gap-2 text-sm text-slate-400 font-medium">
            <Link href="/" className="px-4 py-2 rounded-full hover:bg-white/5 hover:text-white transition-colors">Inicio</Link>
            <Link href="/tienda" className="px-4 py-2 rounded-full text-white" style={{ background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.2)' }}>Tienda</Link>
            <Link href="/r/demo" className="px-4 py-2 rounded-full hover:bg-white/5 hover:text-white transition-colors">Demo</Link>
          </div>
          <button onClick={() => setCartOpen(true)}
            className="relative flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition-colors shadow-md shadow-violet-900/40">
            <span>🛒</span> Carrito
            {cartQty > 0 && (
              <span className="absolute -top-2 -right-2 w-5 h-5 bg-white text-violet-700 rounded-full text-xs font-extrabold flex items-center justify-center shadow-sm">
                {cartQty}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* HERO */}
      <section className="relative pt-20 pb-24 px-6 text-center overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(124,58,237,0.12) 0%, transparent 60%)' }} />
        <div className="relative">
          <div className="inline-flex items-center gap-2 text-violet-300 text-xs font-extrabold px-4 py-2 rounded-full mb-6 tracking-widest uppercase" style={{ background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.2)' }}>
            ★ TIENDA OFICIAL
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight mb-6">
            Carteles NFC + QR para reseñas
          </h1>
          <p className="text-slate-400 text-lg max-w-2xl mx-auto mb-6 leading-relaxed">
            El cliente apoya el celu o escanea el QR — y en 3 segundos está en tu perfil de Google listo para dejarte las 5 estrellas.
          </p>
          <p className="text-sm text-slate-500 inline-block px-4 py-2 rounded-full" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}>
            Los precios no incluyen envío
          </p>
        </div>
      </section>

      {/* PRODUCTOS */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 py-20 lg:py-32">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
          {PRODUCTS.map(p => (
            <ProductCard key={p.id} p={p} onAdd={addToCart} onDetail={(prod, idx) => { setModal(prod); setModalVariantIdx(idx); setModalImgIdx(0) }}/>
          ))}
        </div>
      </section>

      {/* PLANES DEL SISTEMA */}
      <section className="px-6 py-20" style={{ background: 'rgba(255,255,255,0.02)' }}>
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <span className="inline-block text-xs font-bold uppercase tracking-widest text-violet-400 mb-3">Sistema digital</span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white mb-3">
              El cartel necesita el sistema
            </h2>
            <p className="text-slate-400 max-w-xl mx-auto">
              El cartel físico activa el contacto. El sistema gestiona el filtro, el dashboard y las métricas. Los dos juntos son lo que hace la diferencia.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {/* Plan base */}
            <div className="rounded-[2rem] p-8 flex flex-col" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <h3 className="font-extrabold text-white text-xl mb-1">Sistema Calificar</h3>
              <p className="text-sm text-slate-400 mb-6 leading-relaxed">Filtro inteligente de reseñas + dashboard con estadísticas en tiempo real + feedback privado + ranking de empleados.</p>
              <div className="mb-6">
                <div className="flex items-end gap-1">
                  <span className="text-3xl font-black text-white">$5.000</span>
                  <span className="text-sm text-slate-500 mb-1">/mes</span>
                </div>
              </div>
              <ul className="space-y-2 mb-8 flex-1">
                {['Filtro inteligente de reseñas', 'Dashboard con estadísticas', 'Feedback privado del cliente', 'Ranking de empleados', 'QR descargable', 'Soporte por WhatsApp'].map(f => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-slate-300">
                    <span className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 text-violet-400" style={{ background: 'rgba(124,58,237,0.15)' }}>
                      <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="2 6 5 9 10 3"/></svg>
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link href="https://wa.me/5491123867934?text=Hola!%20Quiero%20info%20sobre%20Calificar%20para%20mi%20local."
                className="w-full flex items-center justify-center border border-white/20 text-white font-bold py-3.5 rounded-full hover:bg-white/5 transition-colors text-sm">
                Consultar por WhatsApp
              </Link>
            </div>

            {/* Plan con dominio */}
            <div className="rounded-[2rem] p-8 flex flex-col relative overflow-hidden" style={{ background: 'linear-gradient(135deg, rgba(124,58,237,0.2) 0%, rgba(99,102,241,0.1) 100%)', border: '1px solid rgba(124,58,237,0.35)' }}>
              <div className="absolute top-6 right-6">
                <span className="text-xs font-extrabold bg-violet-600 text-white px-3 py-1.5 rounded-full">★ Recomendado</span>
              </div>
              <h3 className="font-extrabold text-white text-xl mb-1">Dominio Propio</h3>
              <p className="text-sm text-slate-300 mb-6 leading-relaxed">Todo lo del plan base más tu propio dominio registrado. El QR apunta a tu dirección para siempre.</p>
              <div className="mb-1">
                <p className="text-sm font-semibold text-violet-300 mb-1">$30.000 setup único +</p>
                <div className="flex items-end gap-1">
                  <span className="text-3xl font-black text-white">$5.000</span>
                  <span className="text-sm text-slate-400 mb-1">/mes</span>
                </div>
              </div>
              <p className="text-xs text-slate-500 mb-6">Pago anual · incluye dominio + config. completa</p>
              <ul className="space-y-2 mb-8 flex-1">
                {['Todo lo del Sistema Calificar', 'Registro y gestión del dominio', 'QR dinámico de por vida', 'Linktree con tu marca', 'Página calificar.com.ar/tunegocio', 'Soporte prioritario'].map(f => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-slate-300">
                    <span className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 text-violet-300" style={{ background: 'rgba(124,58,237,0.2)' }}>
                      <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="2 6 5 9 10 3"/></svg>
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              <a href={`https://wa.me/${WA_NUM}?text=${encodeURIComponent('Hola! Quiero info sobre el plan Dominio Propio de Calificar.')}`} target="_blank"
                className="w-full flex items-center justify-center bg-violet-600 hover:bg-violet-500 text-white font-bold py-3.5 rounded-full transition-colors text-sm shadow-lg shadow-violet-900/40">
                Quiero este plan
              </a>
            </div>
          </div>

          <p className="text-center text-sm text-slate-500">
            ¿Tenés dudas sobre qué plan elegir?{' '}
            <a href={`https://wa.me/${WA_NUM}?text=${encodeURIComponent('Hola! Quiero saber qué plan de Calificar me conviene.')}`}
              target="_blank" className="text-violet-400 font-semibold underline underline-offset-2 hover:text-violet-300 transition-colors">
              Hablemos por WhatsApp →
            </a>
          </p>
        </div>
      </section>

      {/* SERVICIOS ADICIONALES */}
      <section className="px-6 py-20">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white mb-3">
              ¿Necesitás algo más?
            </h2>
            <p className="text-slate-400 max-w-lg mx-auto">
              Si todavía no tenés presencia digital, te ayudamos con todo. Desde cero o desde donde estés.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
            {[
              { icon: '📱', label: 'Gestión de redes sociales', desc: 'Instagram, Facebook y TikTok' },
              { icon: '🗺️', label: 'Alta en Google Business', desc: 'Tu local en Google Maps' },
              { icon: '🌐', label: 'Registro de dominio', desc: 'tulocal.com.ar o .com' },
              { icon: '🖥️', label: 'Sitio web para tu local', desc: 'Landing page profesional' },
              { icon: '⚙️', label: 'Configuración inicial', desc: 'Te ayudamos a arrancar desde cero' },
              { icon: '📸', label: 'Contenido para redes', desc: 'Fotos y diseños para publicar' },
            ].map(s => (
              <div key={s.label} className="rounded-2xl p-5 flex items-start gap-4" style={{ background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.12)' }}>
                <div className="w-11 h-11 rounded-xl flex items-center justify-center text-xl flex-shrink-0" style={{ background: 'rgba(124,58,237,0.15)' }}>
                  {s.icon}
                </div>
                <div>
                  <p className="font-semibold text-white text-sm mb-0.5">{s.label}</p>
                  <p className="text-xs text-slate-500">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="text-center">
            <a href={`https://wa.me/${WA_NUM}?text=${encodeURIComponent('Hola! Me interesan los servicios adicionales (redes, Google, dominio).')}`}
              target="_blank"
              className="inline-flex items-center gap-2.5 bg-violet-600 hover:bg-violet-500 text-white font-bold px-8 py-4 rounded-full transition-colors shadow-lg shadow-violet-900/40 text-sm">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              Consultar por WhatsApp
            </a>
            <p className="text-xs text-slate-500 mt-3">Te respondemos en menos de 24 hs</p>
          </div>
        </div>
      </section>

      {/* INFO BANNER */}
      <section className="px-6 pb-20">
        <div className="max-w-6xl mx-auto rounded-[2.5rem] py-16 px-8" style={{ background: 'linear-gradient(135deg, rgba(124,58,237,0.18) 0%, rgba(99,102,241,0.08) 100%)', border: '1px solid rgba(124,58,237,0.25)' }}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 text-center">
            {[
              { e:'⚡', t:'Configuración incluida', d:'Programamos el chip NFC con tu link de Google.' },
              { e:'📱', t:'Funciona sin apps', d:'El cliente apoya el celu o escanea. Sin descargar nada.' },
              { e:'🔗', t:'Link dinámico', d:'Cambiás el destino cuando quieras sin cambiar el cartel.' },
            ].map(({ e, t, d }) => (
              <div key={t} className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mb-6" style={{ background: 'rgba(124,58,237,0.2)' }}>{e}</div>
                <h3 className="font-display font-bold text-white text-xl mb-3">{t}</h3>
                <p className="text-slate-400 leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CARRITO DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 backdrop-blur-sm" style={{ background: 'rgba(0,0,0,0.6)' }} onClick={() => setCartOpen(false)}/>
          <div className="relative w-full max-w-md flex flex-col h-full shadow-2xl" style={{ background: '#0F1628', borderLeft: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="flex items-center justify-between px-6 py-5 border-b" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
              <h2 className="font-display font-bold text-xl text-white">Tu carrito 🛒</h2>
              <button onClick={() => setCartOpen(false)} className="text-slate-400 hover:text-white text-2xl transition-colors leading-none">×</button>
            </div>

            <div className="px-6 py-3 border-b" style={{ background: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.06)' }}>
              <p className="text-xs text-slate-500">Los precios no incluyen envío.</p>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {cart.length === 0 ? (
                <div className="text-center py-20">
                  <p className="text-6xl mb-6 opacity-50">🛒</p>
                  <p className="text-slate-400 text-lg font-medium">Tu carrito está vacío</p>
                </div>
              ) : cart.map(item => {
                const key = `${item.product.id}-${item.variantLabel ?? ''}`
                return (
                  <div key={key} className="flex gap-4 items-center">
                    <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-3xl flex-shrink-0" style={{ background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.12)' }}>
                      {item.product.emoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-bold text-white truncate mb-0.5">{item.product.name}</p>
                      {item.variantLabel && <p className="text-xs text-slate-400 mb-1">{item.variantLabel}</p>}
                      <p className="text-sm font-black text-violet-400">{fmt(item.variantPrice)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-3">
                      <button onClick={() => removeFromCart(key)}
                        className="text-slate-500 hover:text-red-400 text-sm transition-colors font-bold">✕</button>
                      <div className="flex items-center rounded-full overflow-hidden text-sm" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}>
                        <button onClick={() => updateQty(key, item.qty - 1)}
                          className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white transition-colors font-bold" style={{ background: 'transparent' }}>−</button>
                        <span className="w-6 text-center font-bold text-white">{item.qty}</span>
                        <button onClick={() => updateQty(key, item.qty + 1)}
                          className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white transition-colors font-bold" style={{ background: 'transparent' }}>+</button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t" style={{ borderColor: 'rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                <div className="flex justify-between text-base mb-2">
                  <span className="text-slate-400 font-medium">Subtotal</span>
                  <span className="font-bold text-white">{fmt(total)}</span>
                </div>
                <div className="flex justify-between text-base mb-6">
                  <span className="text-slate-400 font-medium">Envío</span>
                  <span className="text-slate-500 text-sm">No incluido</span>
                </div>
                <button onClick={checkout}
                  className="w-full bg-violet-600 hover:bg-violet-500 text-white font-bold py-4 rounded-full flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-xl hover:-translate-y-1">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  Pedir por WhatsApp
                </button>
                <p className="text-xs text-slate-500 text-center mt-4 font-medium">Te contactamos para coordinar el pago y envío</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* LIGHTBOX */}
      {lightbox && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="" className="max-w-3xl w-full max-h-[85vh] object-contain rounded-2xl"/>
          <button onClick={() => setLightbox(null)} className="absolute top-4 right-4 text-white text-3xl leading-none bg-white/10 w-10 h-10 rounded-full flex items-center justify-center">×</button>
        </div>
      )}

      {/* MODAL DETALLE */}
      {modal && (() => {
        const modalVariant = modal.variants?.[modalVariantIdx]
        const modalPrice = modalVariant?.price ?? modal.price
        const modalConsultar = modalVariant ? !isPVC(modalVariant.label) : false
        const waModalConsultar = `https://wa.me/${WA_NUM}?text=${encodeURIComponent(`Hola! Quiero consultar el precio del ${modal.name} en ${modalVariant?.label ?? ''}.`)}`
        const imgs = modal.images ?? []
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 backdrop-blur-sm" style={{ background: 'rgba(0,0,0,0.75)' }} onClick={() => setModal(null)}/>
            <div className="relative rounded-[2rem] max-w-md w-full shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto" style={{ background: '#0F1628', border: '1px solid rgba(255,255,255,0.08)' }}>

              {/* Galería de imágenes */}
              {imgs.length > 0 ? (
                <div className="relative bg-black h-56 overflow-hidden">
                  <img
                    src={imgs[modalImgIdx]}
                    alt={modal.name}
                    className="w-full h-full object-contain cursor-zoom-in"
                    onClick={() => setLightbox(imgs[modalImgIdx])}
                  />
                  <button onClick={() => setModal(null)} className="absolute top-3 right-3 text-white bg-black/40 hover:bg-black/60 text-xl leading-none w-8 h-8 rounded-full flex items-center justify-center">×</button>
                  <button onClick={() => setLightbox(imgs[modalImgIdx])} className="absolute bottom-3 right-3 bg-black/40 hover:bg-black/60 text-white text-xs px-2 py-1 rounded-full">
                    🔍 Ampliar
                  </button>
                  {imgs.length > 1 && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                      {imgs.map((_, i) => (
                        <button key={i} onClick={() => setModalImgIdx(i)}
                          className={`w-2 h-2 rounded-full transition-all ${i === modalImgIdx ? 'bg-white' : 'bg-white/40'}`}/>
                      ))}
                    </div>
                  )}
                  {imgs.length > 1 && (
                    <>
                      <button onClick={() => setModalImgIdx(i => (i - 1 + imgs.length) % imgs.length)}
                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white w-8 h-8 rounded-full flex items-center justify-center text-lg">‹</button>
                      <button onClick={() => setModalImgIdx(i => (i + 1) % imgs.length)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white w-8 h-8 rounded-full flex items-center justify-center text-lg">›</button>
                    </>
                  )}
                </div>
              ) : (
                <div className="h-48 flex items-center justify-center relative" style={{ background: 'rgba(124,58,237,0.12)', borderBottom: '1px solid rgba(124,58,237,0.2)' }}>
                  <span className="text-8xl drop-shadow-md">{modal.emoji}</span>
                  <button onClick={() => setModal(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white text-3xl leading-none w-10 h-10 rounded-full flex items-center justify-center pb-1" style={{ background: 'rgba(255,255,255,0.08)' }}>×</button>
                </div>
              )}

              <div className="p-8">
                <div className="mb-5">
                  <h3 className="font-display font-extrabold text-white text-2xl mb-1">{modal.name}</h3>
                  <p className="text-sm font-medium text-slate-400">{modal.sub}</p>
                </div>
                <p className="text-base text-slate-400 leading-relaxed mb-6">{modal.desc}</p>
                <div className="rounded-2xl p-5 mb-4" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <ul className="space-y-3">
                    {modal.feats.map(f => (
                      <li key={f} className="text-sm font-medium flex items-start gap-3 text-slate-300">
                        <span className="text-violet-400 mt-0.5">✓</span>{f}
                      </li>
                    ))}
                  </ul>
                </div>
                {modal.note && (
                  <p className="text-xs text-slate-500 italic mb-4 leading-relaxed px-1">{modal.note}</p>
                )}
                <p className="text-sm text-slate-400 mb-6 font-medium"><span className="mr-2">💡</span> Ideal para: {modal.ideal}</p>

                {/* Selector de variantes */}
                {modal.variants && modal.variants.length > 0 && (
                  <div className="mb-6">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Material</p>
                    <div className="flex gap-2 flex-wrap">
                      {modal.variants.map((v, i) => (
                        <button key={v.label} onClick={() => setModalVariantIdx(i)}
                          className={`text-sm font-semibold px-4 py-2 rounded-full border transition-all ${
                            i === modalVariantIdx
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'text-slate-400 hover:text-white'
                          }`}
                          style={i !== modalVariantIdx ? { background: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.12)' } : undefined}>
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between border-t pt-6" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                  <div>
                    {modalConsultar ? (
                      <p className="text-3xl font-black text-white">Consultar</p>
                    ) : (
                      <>
                        <p className="text-xs text-slate-400">Desde</p>
                        <p className="text-3xl font-black text-white">{fmt(modalPrice)}</p>
                      </>
                    )}
                  </div>
                  {modalConsultar ? (
                    <a href={waModalConsultar} target="_blank"
                      className="bg-violet-600 hover:bg-violet-500 text-white font-bold px-8 py-4 rounded-full transition-colors shadow-lg">
                      Consultar
                    </a>
                  ) : (
                    <button onClick={() => { addToCart(modal, modalVariant?.label, modalPrice); setModal(null) }}
                      className="bg-violet-600 hover:bg-violet-500 text-white font-bold px-8 py-4 rounded-full transition-colors shadow-lg">
                      Agregar
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}