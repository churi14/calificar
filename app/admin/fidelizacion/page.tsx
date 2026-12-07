'use client'

import { useEffect, useState } from 'react'

type Program = {
  id: string
  name: string
  active: boolean
  stamps_goal: number
  reward_description: string
  color_primary: string
  logo_url: string | null
  address: string | null
  created_at: string
  businesses: { name: string; id: string; whatsapp_number?: string | null; owner_email?: string | null } | null
  loyalty_cards: { count: number }[]
}

// WhatsApp necesita el número en formato internacional de Argentina
function waAR(raw: string): string {
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('54')) return d
  d = d.replace(/^0+/, '')
  return '549' + d
}

type Business = { id: string; name: string }

type Coupon = {
  id: string
  coupon_code: string
  note: string
  created_at: string
  redeemed_at: string | null
  client_name: string
  client_phone: string
}

type Milestone = { at: number; label: string }

const EMPTY_FORM = {
  business_id: '',
  name: '',
  description: '',
  logo_url: '',
  cover_url: '',
  color_primary: '#7C3AED',
  stamps_goal: 10,
  reward_description: '',
  address: '',
  lat: '',
  lng: '',
  milestones: [] as Milestone[],
}

export default function AdminFidelizacionPage() {
  const [programs, setPrograms] = useState<Program[]>([])
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)

  function extractDominantColor(file: File): Promise<string | null> {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = 60; canvas.height = 60
        const ctx = canvas.getContext('2d')
        if (!ctx) { resolve(null); return }
        ctx.drawImage(img, 0, 0, 60, 60)
        const { data } = ctx.getImageData(0, 0, 60, 60)
        const colorMap: Record<string, number> = {}
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i+1], b = data[i+2], a = data[i+3]
          if (a < 128) continue                          // transparente
          if (r > 235 && g > 235 && b > 235) continue   // blanco
          if (r < 20 && g < 20 && b < 20) continue      // negro
          const qr = Math.round(r / 40) * 40
          const qg = Math.round(g / 40) * 40
          const qb = Math.round(b / 40) * 40
          const key = `${qr},${qg},${qb}`
          colorMap[key] = (colorMap[key] ?? 0) + 1
        }
        URL.revokeObjectURL(url)
        const top = Object.entries(colorMap).sort((a, b) => b[1] - a[1])[0]
        if (!top) { resolve(null); return }
        let [r, g, b] = top[0].split(',').map(Number)
        // Si el color es muy claro (luminosidad > 0.6), oscurecerlo para que contraste
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
        if (lum > 0.6) { r = Math.round(r * 0.5); g = Math.round(g * 0.5); b = Math.round(b * 0.5) }
        resolve('#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''))
      }
      img.onerror = () => resolve(null)
      img.src = url
    })
  }

  async function handleLogoUpload(file: File) {
    setUploadingLogo(true)

    // Extraer color dominante antes de subir
    const dominantColor = await extractDominantColor(file)

    const fd = new FormData()
    fd.append('file', file)
    const res = await fetch('/api/fidelizacion/admin/upload-logo', { method: 'POST', body: fd })
    const data = await res.json()
    if (data.url) {
      setForm(f => ({
        ...f,
        logo_url: data.url,
        ...(dominantColor ? { color_primary: dominantColor } : {}),
      }))
    }
    setUploadingLogo(false)
  }
  const [selectedProgram, setSelectedProgram] = useState<string | null>(null)
  const [cards, setCards] = useState<Record<string, unknown>[]>([])
  const [loadingCards, setLoadingCards] = useState(false)
  const [newBizName, setNewBizName] = useState('')
  const [creatingBiz, setCreatingBiz] = useState(false)
  const [showNewBiz, setShowNewBiz] = useState(false)
  const [promoModal, setPromoModal] = useState<string | null>(null) // program_id
  const [promoForm, setPromoForm] = useState({ title: '', body: '' })
  const [promoSending, setPromoSending] = useState(false)
  const [promoResult, setPromoResult] = useState<string | null>(null)
  // Cupones del programa (tab "Ver cupones")
  const [selectedCouponProgram, setSelectedCouponProgram] = useState<string | null>(null)
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loadingCoupons, setLoadingCoupons] = useState(false)

  // Modal de perfil de cliente
  type ClientModalData = { card: Record<string, unknown>; programId: string; stampGoal: number; programColor: string }
  const [clientModal, setClientModal] = useState<ClientModalData | null>(null)
  const [clientCoupons, setClientCoupons] = useState<Coupon[]>([])
  const [loadingClientCoupons, setLoadingClientCoupons] = useState(false)
  const [redeemingCouponId, setRedeemingCouponId] = useState<string | null>(null)
  const [couponRowResult, setCouponRowResult] = useState<Record<string, { ok: boolean; msg: string }>>({})

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const [progRes, bizRes] = await Promise.all([
      fetch('/api/fidelizacion/admin'),
      fetch('/api/fidelizacion/admin/businesses'),
    ])
    const { programs: p } = await progRes.json()
    const { businesses: b } = await bizRes.json()
    setPrograms(p ?? [])
    setBusinesses(b ?? [])
    setLoading(false)
  }

  async function loadCards(programId: string) {
    setLoadingCards(true)
    setSelectedProgram(programId)
    const res = await fetch(`/api/fidelizacion/admin/cards?program_id=${programId}`)
    const { cards: c } = await res.json()
    setCards(c ?? [])
    setLoadingCards(false)
  }

  async function openClientModal(card: Record<string, unknown>, programId: string, stampGoal: number, programColor: string) {
    setClientModal({ card, programId, stampGoal, programColor })
    setCouponRowResult({})
    setLoadingClientCoupons(true)
    const res = await fetch(`/api/fidelizacion/admin/coupons?program_id=${programId}`)
    const { coupons: all } = await res.json()
    setClientCoupons((all ?? []).filter((c: Coupon) => c.client_phone === card.phone))
    setLoadingClientCoupons(false)
  }

  async function redeemClientCoupon(couponId: string, couponCode: string) {
    setRedeemingCouponId(couponId)
    const res = await fetch('/api/fidelizacion/redeem-coupon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coupon_code: couponCode }),
    })
    setRedeemingCouponId(null)
    if (res.ok) {
      setCouponRowResult(prev => ({ ...prev, [couponId]: { ok: true, msg: '✅ Canjeado' } }))
      setClientCoupons(prev => prev.map(c => c.id === couponId ? { ...c, redeemed_at: new Date().toISOString() } : c))
    } else if (res.status === 409) {
      setCouponRowResult(prev => ({ ...prev, [couponId]: { ok: false, msg: '⚠️ Ya canjeado' } }))
    } else {
      setCouponRowResult(prev => ({ ...prev, [couponId]: { ok: false, msg: '❌ Error' } }))
    }
    setTimeout(() => setCouponRowResult(prev => { const n = { ...prev }; delete n[couponId]; return n }), 3000)
  }

  function openCreate() {
    setForm(EMPTY_FORM)
    setEditId(null)
    setShowForm(true)
  }

  function openEdit(p: Program & { milestones?: Milestone[] }) {
    setForm({
      business_id: p.businesses?.id ?? '',
      name: p.name,
      description: '',
      logo_url: p.logo_url ?? '',
      cover_url: '',
      color_primary: p.color_primary,
      stamps_goal: p.stamps_goal,
      reward_description: p.reward_description,
      address: p.address ?? '',
      lat: '',
      lng: '',
      milestones: p.milestones ?? [],
    })
    setEditId(p.id)
    setShowForm(true)
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`¿Borrar "${name}"? Se eliminarán todos los clientes y sellos. Esta acción no se puede deshacer.`)) return
    await fetch(`/api/fidelizacion/admin?id=${id}`, { method: 'DELETE' })
    load()
  }

  async function handleSave() {
    setSaving(true)
    const payload = {
      ...form,
      stamps_goal: Number(form.stamps_goal),
      lat: form.lat ? Number(form.lat) : undefined,
      lng: form.lng ? Number(form.lng) : undefined,
      ...(editId ? { id: editId } : {}),
    }

    await fetch('/api/fidelizacion/admin', {
      method: editId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    setSaving(false)
    setShowForm(false)
    load()
  }

  async function createBusiness() {
    if (!newBizName.trim()) return
    setCreatingBiz(true)
    const res = await fetch('/api/fidelizacion/admin/create-business', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newBizName.trim() }),
    })
    const data = await res.json()
    if (data.business) {
      setBusinesses(prev => [...prev, data.business])
      setForm(f => ({ ...f, business_id: data.business.id }))
      setNewBizName('')
      setShowNewBiz(false)
    }
    setCreatingBiz(false)
  }


  async function loadCoupons(programId: string) {
    setLoadingCoupons(true)
    setSelectedCouponProgram(programId)
    const res = await fetch(`/api/fidelizacion/admin/coupons?program_id=${programId}`)
    const { coupons: c } = await res.json()
    setCoupons(c ?? [])
    setLoadingCoupons(false)
  }

  async function sendPromo() {
    if (!promoModal || !promoForm.title || !promoForm.body) return
    setPromoSending(true)
    setPromoResult(null)

    // promoModal puede ser "program_id" o "card:card_id:program_id"
    const isIndividual = promoModal.startsWith('card:')
    const body = isIndividual
      ? { card_id: promoModal.split(':')[1], program_id: promoModal.split(':')[2], ...promoForm }
      : { program_id: promoModal, ...promoForm }

    const res = await fetch('/api/fidelizacion/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    setPromoSending(false)
    setPromoResult(data.sent !== undefined ? `✓ Enviado a ${data.sent} destinatario${data.sent !== 1 ? 's' : ''}` : '❌ Error al enviar')
  }

  const selectedProgramData = programs.find(p => p.id === selectedProgram)

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Fidelización</h1>
          <p className="text-sm text-gray-500 mt-0.5">Programas de puntos y sellos por negocio</p>
        </div>
        <div className="flex items-center gap-3">
          <a href="/admin/fidelizacion/planes"
            className="border border-violet-300 text-violet-700 font-bold px-4 py-2.5 rounded-xl text-sm hover:bg-violet-50 transition-colors">
            💳 Gestionar planes
          </a>
          <button
            onClick={openCreate}
            className="bg-violet-600 hover:bg-violet-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-colors"
          >
            + Nuevo programa
          </button>
        </div>
      </div>

      {/* Modal formulario */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-5">
              {editId ? 'Editar programa' : 'Nuevo programa'}
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Negocio</label>
                <select
                  value={form.business_id}
                  onChange={e => setForm(f => ({ ...f, business_id: e.target.value }))}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                >
                  <option value="">Seleccioná un negocio</option>
                  {businesses.map((b: Business) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                {!showNewBiz ? (
                  <button
                    type="button"
                    onClick={() => setShowNewBiz(true)}
                    className="mt-1.5 text-xs text-violet-600 font-semibold hover:underline"
                  >
                    + Crear negocio nuevo
                  </button>
                ) : (
                  <div className="mt-2 flex gap-2">
                    <input
                      autoFocus
                      value={newBizName}
                      onChange={e => setNewBizName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && createBusiness()}
                      placeholder="Nombre del negocio"
                      className="flex-1 border border-violet-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                    />
                    <button
                      type="button"
                      onClick={createBusiness}
                      disabled={creatingBiz || !newBizName.trim()}
                      className="bg-violet-600 text-white text-xs font-bold px-3 py-2 rounded-xl disabled:opacity-50"
                    >
                      {creatingBiz ? '...' : 'Crear'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowNewBiz(false); setNewBizName('') }}
                      className="text-gray-400 text-xs px-2"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Nombre del programa</label>
                <input
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Club de puntos, Tarjeta frecuente..."
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Sellos para premio</label>
                  <input
                    type="number"
                    value={form.stamps_goal}
                    onChange={e => setForm(f => ({ ...f, stamps_goal: Number(e.target.value) }))}
                    min={1}
                    max={50}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Color primario</label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="text"
                      value={form.color_primary}
                      onChange={e => setForm(f => ({ ...f, color_primary: e.target.value }))}
                      placeholder="#7C3AED"
                      className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-400"
                    />
                    <label className="cursor-pointer flex-shrink-0">
                      <div
                        className="w-10 h-10 rounded-lg border-2 border-gray-200 hover:border-violet-400 transition-colors"
                        style={{ backgroundColor: form.color_primary }}
                      />
                      <input
                        type="color"
                        value={form.color_primary}
                        onChange={e => setForm(f => ({ ...f, color_primary: e.target.value }))}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Premio al completar</label>
                <input
                  value={form.reward_description}
                  onChange={e => setForm(f => ({ ...f, reward_description: e.target.value }))}
                  placeholder="Café gratis, 20% de descuento..."
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Logo del negocio</label>
                <div className="flex items-center gap-3">
                  {form.logo_url && (
                    <img src={form.logo_url} alt="" className="w-14 h-14 rounded-xl object-contain bg-gray-50 border border-gray-100 p-1 flex-shrink-0" />
                  )}
                  <label className={`flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-xl py-3 px-4 cursor-pointer transition-colors ${uploadingLogo ? 'border-violet-300 bg-violet-50' : 'border-gray-200 hover:border-violet-400 hover:bg-violet-50'}`}>
                    <span className="text-xs font-semibold text-gray-500">
                      {uploadingLogo ? 'Subiendo...' : form.logo_url ? '📁 Cambiar logo' : '📁 Subir logo (.png, .svg, .jpg)'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/svg+xml,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={e => { const f = e.target.files?.[0]; if (f) handleLogoUpload(f) }}
                      disabled={uploadingLogo}
                    />
                  </label>
                </div>
                {form.logo_url && (
                  <input
                    value={form.logo_url}
                    onChange={e => setForm(f => ({ ...f, logo_url: e.target.value }))}
                    placeholder="https://..."
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-400 mt-2 focus:outline-none focus:ring-1 focus:ring-violet-400"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Dirección del local</label>
                <input
                  value={form.address}
                  onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
                  placeholder="Av. Corrientes 1234, CABA"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Latitud (GPS)</label>
                  <input
                    value={form.lat}
                    onChange={e => setForm(f => ({ ...f, lat: e.target.value }))}
                    placeholder="-34.6037"
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Longitud (GPS)</label>
                  <input
                    value={form.lng}
                    onChange={e => setForm(f => ({ ...f, lng: e.target.value }))}
                    placeholder="-58.3816"
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
              </div>
              <p className="text-xs text-gray-400">
                Las coordenadas GPS permiten que Google Wallet notifique al cliente cuando está cerca del local.
                Buscá la dirección en Google Maps, clic derecho → "¿Qué hay aquí?" para copiar lat/lng.
              </p>

              {/* Preview del mapa */}
              {form.lat && form.lng && (
                <div className="rounded-xl overflow-hidden border border-gray-100 mt-1">
                  <iframe
                    width="100%"
                    height="180"
                    loading="lazy"
                    style={{ border: 0 }}
                    src={`https://maps.google.com/maps?q=${form.lat},${form.lng}&z=16&output=embed`}
                  />
                  <a
                    href={`https://maps.google.com/?q=${form.lat},${form.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-center text-xs text-violet-600 font-semibold py-2 hover:bg-gray-50 transition-colors"
                  >
                    Ver en Google Maps →
                  </a>
                </div>
              )}
            </div>

              {/* Milestones intermedios */}
              <div className="border-t border-gray-100 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700">Premios intermedios</label>
                    <p className="text-xs text-gray-400 mt-0.5">El contador se reinicia en cada hito.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, milestones: [...f.milestones, { at: 3, label: '20% OFF' }] }))}
                    className="text-xs font-bold text-violet-600 hover:text-violet-500 bg-violet-50 hover:bg-violet-100 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    + Agregar hito
                  </button>
                </div>
                {form.milestones.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-3 bg-gray-50 rounded-xl">
                    Sin hitos intermedios. El cliente solo recibe el premio al completar todos los sellos.
                  </p>
                )}
                <div className="space-y-2">
                  {form.milestones.map((m, i) => (
                    <div key={i} className="flex items-center gap-2 bg-violet-50 rounded-xl px-3 py-2">
                      <span className="text-xs text-gray-500 font-semibold whitespace-nowrap">Sello</span>
                      <input
                        type="number"
                        value={m.at}
                        min={1}
                        max={form.stamps_goal - 1}
                        onChange={e => setForm(f => ({
                          ...f,
                          milestones: f.milestones.map((ms, idx) => idx === i ? { ...ms, at: Number(e.target.value) } : ms)
                        }))}
                        className="w-14 border border-violet-200 rounded-lg px-2 py-1 text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white"
                      />
                      <span className="text-xs text-gray-500 font-semibold">→</span>
                      <input
                        type="text"
                        value={m.label}
                        onChange={e => setForm(f => ({
                          ...f,
                          milestones: f.milestones.map((ms, idx) => idx === i ? { ...ms, label: e.target.value } : ms)
                        }))}
                        placeholder="20% OFF, café gratis..."
                        className="flex-1 border border-violet-200 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setForm(f => ({ ...f, milestones: f.milestones.filter((_, idx) => idx !== i) }))}
                        className="text-red-400 hover:text-red-600 text-sm font-bold px-1"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowForm(false)}
                className="flex-1 border border-gray-200 text-gray-600 font-semibold py-2.5 rounded-xl text-sm hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !form.business_id || !form.name || !form.reward_description}
                className="flex-1 bg-violet-600 hover:bg-violet-700 text-white font-bold py-2.5 rounded-xl text-sm transition-colors disabled:opacity-50"
              >
                {saving ? 'Guardando...' : editId ? 'Guardar cambios' : 'Crear programa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal enviar promoción */}
      {promoModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-1">Enviar promoción 🔔</h2>
            <p className="text-xs text-gray-400 mb-5">
              Se enviará una notificación push a todos los clientes del programa que la tengan activada.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Título</label>
                <input
                  value={promoForm.title}
                  onChange={e => setPromoForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="¡Oferta especial hoy!"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Mensaje</label>
                <textarea
                  value={promoForm.body}
                  onChange={e => setPromoForm(f => ({ ...f, body: e.target.value }))}
                  placeholder="Hoy 2x1 en postres. ¡Vení a verlo!"
                  rows={3}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                />
              </div>
            </div>

            {promoResult && (
              <p className={`text-sm font-semibold mt-4 ${promoResult.startsWith('✓') ? 'text-green-600' : 'text-red-500'}`}>
                {promoResult}
              </p>
            )}

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => { setPromoModal(null); setPromoForm({ title: '', body: '' }); setPromoResult(null) }}
                className="flex-1 border border-gray-200 text-gray-600 font-semibold py-2.5 rounded-xl text-sm hover:bg-gray-50 transition-colors"
              >
                Cerrar
              </button>
              <button
                onClick={sendPromo}
                disabled={promoSending || !promoForm.title || !promoForm.body}
                className="flex-1 bg-violet-600 hover:bg-violet-700 text-white font-bold py-2.5 rounded-xl text-sm transition-colors disabled:opacity-50"
              >
                {promoSending ? 'Enviando...' : 'Enviar notificación'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal perfil de cliente */}
      {clientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-6 pb-4" style={{ background: `linear-gradient(135deg, ${clientModal.programColor}, ${clientModal.programColor}cc)` }}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-white/70 text-xs font-semibold uppercase tracking-widest mb-1">Perfil de cliente</p>
                  <p className="text-white font-extrabold text-xl leading-tight">{clientModal.card.name as string || '—'}</p>
                  <p className="text-white/80 text-sm mt-0.5">{clientModal.card.phone as string}</p>
                </div>
                <button onClick={() => setClientModal(null)} className="text-white/70 hover:text-white text-2xl leading-none">×</button>
              </div>
              {/* Sellos */}
              <div className="flex gap-3 mt-4">
                <div className="bg-white/20 rounded-2xl px-4 py-2 text-center">
                  <p className="text-white font-extrabold text-lg">{clientModal.card.stamps as number}<span className="text-white/60 text-sm">/{clientModal.stampGoal}</span></p>
                  <p className="text-white/70 text-[11px]">sellos</p>
                </div>
                <div className="bg-white/20 rounded-2xl px-4 py-2 text-center">
                  <p className="text-white font-extrabold text-lg">{clientModal.card.total_visits as number}</p>
                  <p className="text-white/70 text-[11px]">visitas</p>
                </div>
                {!!clientModal.card.birth_date && (
                  <div className="bg-white/20 rounded-2xl px-4 py-2 text-center">
                    <p className="text-white font-extrabold text-lg">
                      {new Date(clientModal.card.birth_date as string).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })}
                    </p>
                    <p className="text-white/70 text-[11px]">cumple</p>
                  </div>
                )}
              </div>
            </div>

            {/* Cupones */}
            <div className="p-6 pt-4 max-h-80 overflow-y-auto">
              <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">Cupones</p>
              {loadingClientCoupons ? (
                <p className="text-xs text-gray-400 text-center py-4">Cargando...</p>
              ) : clientCoupons.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">Sin cupones todavía.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {clientCoupons.map(c => (
                    <div key={c.id} className={`rounded-xl p-3 border ${c.redeemed_at ? 'bg-gray-50 border-gray-100' : 'bg-violet-50 border-violet-200'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono font-bold text-sm text-violet-700 tracking-wider">{c.coupon_code}</p>
                          <p className="text-xs text-gray-500 truncate">{c.note}</p>
                          <p className="text-[11px] text-gray-400">{new Date(c.created_at).toLocaleDateString('es-AR')}</p>
                        </div>
                        {c.redeemed_at ? (
                          <span className="flex-shrink-0 text-[10px] bg-gray-200 text-gray-500 font-bold px-2 py-1 rounded-full">Canjeado</span>
                        ) : couponRowResult[c.id] ? (
                          <span className={`flex-shrink-0 text-[11px] font-bold ${couponRowResult[c.id].ok ? 'text-green-600' : 'text-red-500'}`}>
                            {couponRowResult[c.id].msg}
                          </span>
                        ) : (
                          <button
                            onClick={() => redeemClientCoupon(c.id, c.coupon_code)}
                            disabled={redeemingCouponId === c.id}
                            className="flex-shrink-0 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                          >
                            {redeemingCouponId === c.id ? '...' : 'Canjear'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 pb-5">
              <button
                onClick={() => setClientModal(null)}
                className="w-full border border-gray-200 text-gray-600 font-semibold py-2.5 rounded-xl text-sm hover:bg-gray-50 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lista de programas */}
      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="w-8 h-8 border-4 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
        </div>
      ) : programs.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-4xl mb-3">🎴</p>
          <p className="font-semibold">No hay programas todavía</p>
          <p className="text-sm mt-1">Creá el primero para empezar.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar por negocio, email o teléfono"
            aria-label="Buscar programas"
            className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:border-gray-400"
          />
          {programs.filter(p => {
            const text = query.trim().toLowerCase()
            return !text || [p.name, p.businesses?.name, p.businesses?.owner_email, p.businesses?.whatsapp_number]
              .some(v => v?.toLowerCase().includes(text))
          }).map(p => {
            const cardCount = p.loyalty_cards?.[0]?.count ?? 0

            return (
              <div key={p.id} className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-sm transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-14 h-14 rounded-xl flex items-center justify-center text-white font-bold text-sm overflow-hidden flex-shrink-0"
                      style={{ backgroundColor: p.color_primary }}
                    >
                      {p.logo_url ? (
                        <img src={p.logo_url} alt="" className="w-full h-full object-contain p-1" />
                      ) : '★'}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900 text-sm">{p.name}</p>
                      <p className="text-xs text-gray-400">{p.businesses?.name ?? '—'}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {p.businesses?.whatsapp_number ? (
                          <a
                            href={`https://wa.me/${waAR(p.businesses.whatsapp_number)}?text=${encodeURIComponent(`Hola! Te escribo de Calificar por ${p.businesses.name}.`)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
                          >
                            💬 WhatsApp · {p.businesses.whatsapp_number}
                          </a>
                        ) : (
                          <span className="text-xs text-gray-300">Sin teléfono cargado</span>
                        )}
                        {p.businesses?.owner_email && <span className="text-xs text-gray-400">{p.businesses.owner_email}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${p.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {p.active ? 'Activo' : 'Inactivo'}
                    </span>
                    <button
                      onClick={() => openEdit(p)}
                      className="text-xs text-violet-600 font-semibold hover:underline"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => handleDelete(p.id, p.name)}
                      className="ml-4 pl-4 border-l border-gray-200 text-xs text-red-400 font-semibold hover:underline"
                    >
                      Borrar
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-4">
                  <div className="bg-gray-50 rounded-xl p-3 text-center">
                    <p className="text-lg font-extrabold text-gray-900">{cardCount}</p>
                    <p className="text-xs text-gray-400">clientes</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3 text-center">
                    <p className="text-lg font-extrabold text-gray-900">{p.stamps_goal}</p>
                    <p className="text-xs text-gray-400">sellos/premio</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3 text-center truncate">
                    <p className="text-sm font-bold text-gray-900 truncate">{p.reward_description}</p>
                    <p className="text-xs text-gray-400">premio</p>
                  </div>
                </div>

                {/* Links útiles */}
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <a
                    href={`/s/${p.id}`}
                    target="_blank"
                    className="bg-violet-50 text-violet-600 font-semibold px-3 py-1.5 rounded-lg hover:bg-violet-100 transition-colors"
                  >
                    🔗 Link de registro
                  </a>
                  <button
                    onClick={() => {
                      const url = `https://calificar.com.ar/fidelizacion/stamp?program=${p.id}`
                      navigator.clipboard.writeText(url)
                      alert(`✅ URL copiada al portapapeles:\n\n${url}\n\nGrabala en el chip NFC con la app "NFC Tools".`)
                    }}
                    className="bg-amber-50 text-amber-600 font-semibold px-3 py-1.5 rounded-lg hover:bg-amber-100 transition-colors"
                  >
                    📡 URL del NFC
                  </button>
                  <button
                    onClick={() => selectedProgram === p.id ? setSelectedProgram(null) : loadCards(p.id)}
                    className="bg-gray-100 text-gray-600 font-semibold px-3 py-1.5 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    {selectedProgram === p.id ? '▲ Ocultar clientes' : '▼ Ver clientes'}
                  </button>
                  <button
                    onClick={() => { setPromoModal(p.id); setPromoForm({ title: '', body: '' }); setPromoResult(null) }}
                    className="bg-violet-50 text-violet-700 font-semibold px-3 py-1.5 rounded-lg hover:bg-violet-100 transition-colors"
                  >
                    🔔 Enviar promo
                  </button>
                  <button
                    onClick={() => selectedCouponProgram === p.id ? setSelectedCouponProgram(null) : loadCoupons(p.id)}
                    className="bg-emerald-50 text-emerald-700 font-semibold px-3 py-1.5 rounded-lg hover:bg-emerald-100 transition-colors"
                  >
                    {selectedCouponProgram === p.id ? '▲ Ocultar cupones' : '🎟 Ver cupones'}
                  </button>
                </div>

                {/* QR de registro para imprimir */}
                <div className="mt-3 border-t border-gray-100 pt-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">QR de registro</p>
                  <div className="flex items-center gap-4">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(`https://calificar.com.ar/s/${p.id}`)}&color=0F172A&bgcolor=FFFFFF&qzone=1`}
                      alt="QR registro"
                      width={100}
                      height={100}
                      className="rounded-xl border border-gray-100"
                    />
                    <div className="text-xs text-gray-500">
                      <p className="font-semibold text-gray-700 mb-1">Escaneá para unirte</p>
                      <p className="text-[11px] break-all text-gray-400">{`calificar.com.ar/s/${p.id}`}</p>
                      <a
                        href={`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(`https://calificar.com.ar/s/${p.id}`)}&color=0F172A&bgcolor=FFFFFF&qzone=2`}
                        download={`qr-registro-${p.id}.png`}
                        className="inline-block mt-2 bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold px-3 py-1 rounded-lg text-[11px] transition-colors"
                      >
                        ⬇ Descargar QR
                      </a>
                    </div>
                  </div>
                </div>

                {/* Tabla de cupones */}
                {selectedCouponProgram === p.id && (
                  <div className="mt-4 border-t border-gray-100 pt-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">Cupones generados</p>
                    {loadingCoupons ? (
                      <p className="text-xs text-gray-400 text-center py-4">Cargando...</p>
                    ) : coupons.length === 0 ? (
                      <p className="text-xs text-gray-400 text-center py-4">No hay cupones generados todavía.</p>
                    ) : (
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-gray-400 font-semibold uppercase tracking-wide border-b border-gray-100">
                            <th className="text-left pb-2">Cliente</th>
                            <th className="text-left pb-2">Código</th>
                            <th className="text-left pb-2">Premio</th>
                            <th className="text-left pb-2">Fecha</th>
                            <th className="text-center pb-2">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {coupons.map(c => (
                            <tr key={c.id} className="hover:bg-gray-50">
                              <td className="py-2">
                                <p className="font-medium text-gray-900">{c.client_name}</p>
                                <p className="text-gray-400">{c.client_phone}</p>
                              </td>
                              <td className="py-2 font-mono font-bold text-violet-700 tracking-wide">{c.coupon_code}</td>
                              <td className="py-2 text-gray-600">{c.note}</td>
                              <td className="py-2 text-gray-400">{new Date(c.created_at).toLocaleDateString('es-AR')}</td>
                              <td className="py-2 text-center">
                                {c.redeemed_at ? (
                                  <span className="inline-block bg-gray-100 text-gray-500 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                    Canjeado
                                  </span>
                                ) : (
                                  <span className="inline-block bg-amber-50 text-amber-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                    Pendiente
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {/* Tabla de clientes */}
                {selectedProgram === p.id && (
                  <div className="mt-4 border-t border-gray-100 pt-4">
                    {loadingCards ? (
                      <p className="text-xs text-gray-400 text-center py-4">Cargando...</p>
                    ) : cards.length === 0 ? (
                      <p className="text-xs text-gray-400 text-center py-4">Sin clientes todavía.</p>
                    ) : (
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-gray-400 font-semibold uppercase tracking-wide border-b border-gray-100">
                            <th className="text-left pb-2">Nombre</th>
                            <th className="text-left pb-2">Teléfono</th>
                            <th className="text-center pb-2">Sellos</th>
                            <th className="text-center pb-2">Visitas</th>
                            <th className="text-left pb-2">Cumple</th>
                            <th className="text-left pb-2">Desde</th>
                            <th className="pb-2"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {(cards as Record<string, unknown>[]).map((c) => (
                            <tr key={c.id as string} className="hover:bg-gray-50">
                              <td className="py-2 font-medium text-gray-900">{c.name as string || '—'}</td>
                              <td className="py-2 text-gray-500">{c.phone as string}</td>
                              <td className="py-2 text-center">
                                <span className="font-bold text-violet-700">{c.stamps as number}</span>
                                <span className="text-gray-400">/{p.stamps_goal}</span>
                              </td>
                              <td className="py-2 text-center text-gray-500">{c.total_visits as number}</td>
                              <td className="py-2 text-gray-400">
                                {c.birth_date ? new Date(c.birth_date as string).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) : '—'}
                              </td>
                              <td className="py-2 text-gray-400">
                                {new Date(c.created_at as string).toLocaleDateString('es-AR')}
                              </td>
                              <td className="py-2">
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => openClientModal(c, p.id, p.stamps_goal, p.color_primary)}
                                    className="text-[10px] bg-violet-50 hover:bg-violet-100 text-violet-700 font-bold px-2 py-1 rounded-lg transition-colors"
                                  >
                                    Ver
                                  </button>
                                  <button
                                    onClick={() => { setPromoModal(`card:${c.id as string}:${p.id}`); setPromoForm({ title: '', body: '' }); setPromoResult(null) }}
                                    className="text-[10px] bg-gray-50 hover:bg-gray-100 text-gray-500 font-semibold px-2 py-1 rounded-lg transition-colors"
                                  >
                                    📣
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Negocios sin programa */}
      {!loading && (() => {
        const bizIdsWithProgram = new Set(programs.map(p => p.businesses?.id).filter(Boolean))
        const orphanBizs = businesses.filter(b => !bizIdsWithProgram.has(b.id))
        if (orphanBizs.length === 0) return null
        return (
          <div className="mt-8">
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-base font-bold text-gray-700">Registros sin programa</h2>
              <span className="text-xs font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">{orphanBizs.length}</span>
            </div>
            <p className="text-xs text-gray-400 mb-4">Estos negocios se registraron pero no tienen un programa de fidelidad creado. Podés crearles uno desde el botón &quot;+ Nuevo programa&quot;.</p>
            <div className="grid gap-3">
              {orphanBizs.map(b => (
                <div key={b.id} className="bg-white border border-amber-100 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600 font-bold text-sm flex-shrink-0">
                      {b.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-800 text-sm">{b.name}</p>
                      <p className="text-[11px] text-gray-400 font-mono">{b.id}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={async () => {
                        if (!confirm(`¿Eliminar "${b.name}" por completo?

Se borra el negocio, todos sus datos y el usuario con el que se registró (el email queda libre). No se puede deshacer.`)) return
                        const res = await fetch(`/api/fidelizacion/admin/businesses?id=${b.id}&delete_user=1`, { method: 'DELETE' })
                        const d = await res.json().catch(() => ({}))
                        if (!res.ok) { alert(d.error ?? 'No se pudo eliminar'); return }
                        load()
                      }}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                    >
                      Eliminar
                    </button>
                    <button
                      onClick={() => { setForm(f => ({ ...f, business_id: b.id })); setEditId(null); setShowForm(true) }}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl bg-violet-600 text-white hover:bg-violet-700 transition-colors"
                    >
                      + Crear programa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })()}
    </div>
  )
}
