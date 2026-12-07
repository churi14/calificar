'use client'

/**
 * Calificar Puntos en el home: el selector Sellos / Puntos, el celular de ejemplo y los textos de esa versión.
 * El home (app/fidelizacion/page.tsx) usa esto cuando se elige "Calificar Puntos".
 */
import { Coins, Stamp } from '@phosphor-icons/react'

export type Product = 'sellos' | 'puntos'

export function ProductSelector({ value, onChange }: { value: Product; onChange: (p: Product) => void }) {
  const items: { id: Product; name: string; sub: string; Icon: typeof Coins }[] = [
    { id: 'sellos', name: 'Calificar Fidelización', sub: 'Tarjeta de sellos', Icon: Stamp },
    { id: 'puntos', name: 'Calificar Puntos', sub: 'Descuento por compra', Icon: Coins },
  ]
  // Dos mitades iguales: una pastilla violeta se desliza de una a la otra (translateX del 100% de su propio ancho)
  return (
    <div className="lg:col-span-2 flex justify-center w-full">
      <div role="tablist" aria-label="Elegí tu programa" className="relative grid grid-cols-2 p-1.5 rounded-2xl bg-white border border-violet-200 shadow-sm w-full max-w-[520px]">
        <span
          aria-hidden="true"
          className="product-pill absolute top-1.5 bottom-1.5 left-1.5 rounded-xl bg-violet-600 shadow-md shadow-violet-300/60"
          style={{ width: 'calc((100% - 12px) / 2)', transform: value === 'puntos' ? 'translateX(100%)' : 'translateX(0)' }}
        />
        {items.map(({ id, name, sub, Icon }) => {
          const on = value === id
          return (
            <button
              key={id}
              role="tab"
              aria-selected={on}
              onClick={() => onChange(id)}
              className={`product-tab relative z-10 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-3 px-2 sm:px-5 py-3 rounded-xl text-center sm:text-left ${on ? 'text-white' : 'text-zinc-700 hover:text-violet-700'}`}
            >
              <Icon size={26} weight={on ? 'fill' : 'regular'} aria-hidden="true" className="shrink-0" />
              <span>
                <span className="block text-sm font-bold leading-tight">{name}</span>
                <span className={`block text-xs ${on ? 'text-violet-100' : 'text-zinc-500'}`}>{sub}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Estilos de las animaciones del home: la pastilla del selector, el fondo que se expande desde el selector
 * y la entrada suave del título y el celular. Con "reducir movimiento" activado en el sistema, no se anima.
 */
export const productAnimationCss = `
  .product-pill { transition: transform 560ms cubic-bezier(0.33, 1, 0.68, 1); }
  .product-tab { transition: color 400ms ease; }
  /* El fondo se funde de un color al otro, sin bordes duros */
  .hero-bg-layer { transition: opacity 1100ms cubic-bezier(0.4, 0, 0.2, 1); }
  /* El título y el celular salen con un fundido y entran los nuevos (el cambio de contenido espera a que termine la salida) */
  .hero-swap { transition: opacity 240ms ease, transform 240ms ease; }
  .hero-swap.is-fading { opacity: 0; transform: translateY(-10px); }
  @keyframes productIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
  .product-in { animation: productIn 650ms cubic-bezier(0.22, 1, 0.36, 1) backwards; }
  @media (prefers-reduced-motion: reduce) {
    .product-pill, .product-tab, .hero-bg-layer, .hero-swap { transition: none; }
    .product-in { animation: none; }
  }
`

/** La pantalla que ve el cliente de un negocio de puntos, con datos de ejemplo (mismo tamaño que la tarjeta de sellos) */
export function PhonePointsPreview() {
  return (
    <div
      className="origin-top-left scale-[0.697] sm:scale-[0.779] select-none pointer-events-none"
      style={{ width: 390, height: 896, backgroundColor: '#09090b' }}
      aria-hidden="true"
    >
      <div className="flex flex-col items-center">
        <div className="w-full max-w-sm px-4 pt-14 pb-2">
          <div className="relative rounded-3xl overflow-hidden shadow-2xl" style={{ background: 'linear-gradient(145deg, #7C3AEDf0, #7C3AEDbb)' }}>
            <div className="px-6 pt-7 pb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium mb-0.5 text-white/60">Marta Gómez</p>
                <p className="font-extrabold text-xl leading-tight text-white">Tu minimercado</p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0">
                <Coins size={30} weight="fill" color="#FFFFFF" />
              </div>
            </div>
            <div className="px-6 pt-2 pb-7 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-white/70">Tenés acumulado</p>
              <p className="font-extrabold text-white mt-1" style={{ fontSize: 64, lineHeight: 1.05 }}>$600</p>
              <p className="text-sm text-white/80 mt-1">de descuento · 120 puntos</p>
            </div>
          </div>
        </div>

        <div className="w-full max-w-sm px-4 mt-4 flex flex-col gap-3">
          <div className="rounded-3xl p-6 bg-white/5 border border-white/10">
            <p className="text-xs font-bold uppercase tracking-widest mb-3 text-white/70">Cómo suma</p>
            <p className="text-sm text-white/80 leading-relaxed">Cada $1.000 que comprás sumás 10 puntos.</p>
            <p className="text-sm text-white/80 leading-relaxed mt-1">Cada 100 puntos valen $500 de descuento.</p>
            <p className="text-sm text-white/80 leading-relaxed mt-1">Los puntos no vencen.</p>
          </div>
          <div className="rounded-3xl p-6 text-center bg-white/5 border border-white/10">
            <p className="text-xs font-bold uppercase tracking-widest mb-1 text-white/70">En la caja</p>
            <p className="text-2xl font-extrabold text-white tracking-wide">Decí tu DNI</p>
            <p className="text-xs mt-3 text-white/50">El encargado lo busca, descuenta tus puntos y te cobra menos</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export const pointsSteps = [
  { num: '01', title: 'Definís tus reglas', desc: 'Elegís cuántos puntos suma cada $ gastado y cuánto descuento vale cada tanto de puntos.' },
  { num: '02', title: 'El cliente se registra', desc: 'En la caja alcanza con DNI y nombre. No necesita celular ni QR.' },
  { num: '03', title: 'Sumás sus puntos al cobrar', desc: 'Buscás al cliente por DNI desde tu celular o tu compu, cargás el total y se suman solos.' },
  { num: '04', title: 'Usa su descuento', desc: 'Ves cuánto tiene acumulado, elegís usarlo todo o una parte, y el sistema te dice cuánto cobrar.' },
]

export const pointsFeatures = [
  { icon: '🧾', title: 'Descuento en pesos', desc: 'Los puntos se usan como plata sobre el total de la compra. No necesitás posnet ni cambiar cómo cobrás.' },
  { icon: '🔎', title: 'Cliente por DNI', desc: 'Lo encontrás en segundos, sin tarjetas ni apps. El DNI evita duplicados y pérdida de registros.' },
  { icon: '♾️', title: 'Sin tope ni vencimiento', desc: 'Los puntos se van acumulando todo el tiempo que el cliente siga comprando.' },
  { icon: '📲', title: 'QR propio de registro', desc: 'El cliente se anota solo con su celular y después mira cuánto descuento lleva acumulado.' },
  { icon: '🎂', title: 'Aviso de cumpleaños', desc: 'La caja te avisa cuando un cliente cumple años, así le ofrecés algo. Aunque no use el celular.' },
  { icon: '📊', title: 'Panel de gestión', desc: 'Ves compras, puntos y descuentos usados desde el celular o la compu, con tu equipo.' },
  { icon: '🛒', title: 'Caja integrada', desc: 'Productos con escáner, promos, gastos y cierre del día. En el plan Caja integrada.' },
  { icon: '✨', title: 'Puntos dobles', desc: 'Elegís los días flojos y ese día cada compra suma el doble. Desde el plan Varios locales.' },
  { icon: '📈', title: 'Reportes', desc: 'Qué se vende, tus mejores clientes y quién dejó de venir. Desde el plan Varios locales.' },
]

export const pointsFaqs = [
  { q: '¿El cliente necesita descargar una app?', a: 'No. Ni siquiera necesita celular: en la caja alcanza con decir su DNI.' },
  { q: '¿Necesito posnet o un sistema de caja?', a: 'No. Vos cargás el total de la compra en el panel, desde el celular o la compu, y el sistema te dice cuánto cobrar con el descuento aplicado. Si querés registrar cada venta, el plan Caja integrada lo hace; no cobra por vos ni emite factura.' },
  { q: '¿Cómo se define cuánto vale cada punto?', a: 'Lo configurás vos: cada cuántos pesos de compra suma puntos y cuántos puntos hacen falta para cada descuento. Podés cambiarlo cuando quieras.' },
  { q: '¿Se puede usar solo una parte de lo acumulado?', a: 'Sí. En cada compra elegís usar todo el descuento, nada, o el monto que quieras, y el resto queda para la próxima.' },
  { q: '¿Puedo probar antes de pagar?', a: 'Sí. Tenés 14 días gratis sin tarjeta de crédito.' },
]
