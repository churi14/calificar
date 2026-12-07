'use client'

/**
 * Anuncio de Calificar Puntos mientras no está publicado. Al pasar el mouse (o al tocarlo en el
 * celular) se levanta, cruza un brillo, saltan puntos y aparece de qué se trata.
 */
const COINS = [
  { text: '+10', left: '14%', delay: '0ms' },
  { text: '+25', left: '46%', delay: '120ms' },
  { text: '+50', left: '78%', delay: '240ms' },
]

export default function PointsTeaser() {
  return (
    <button
      type="button"
      aria-label="Calificar Puntos, próximamente: sumá puntos por cada compra"
      className="group relative mt-8 block w-full max-w-md cursor-default text-left transition-transform duration-300 hover:-translate-y-1 focus-visible:-translate-y-1 focus:outline-none motion-reduce:transition-none"
    >
      {COINS.map(coin => (
        <span
          key={coin.text}
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 z-10 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-extrabold text-amber-950 opacity-0 shadow-md transition-all duration-500 group-hover:-translate-y-5 group-hover:opacity-100 group-focus:-translate-y-5 group-focus:opacity-100 motion-reduce:transition-none"
          style={{ left: coin.left, transitionDelay: coin.delay }}
        >
          {coin.text}
        </span>
      ))}

      <span className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-dashed border-violet-300 bg-white/80 px-4 py-3 transition-all duration-300 group-hover:border-solid group-hover:border-violet-600 group-hover:shadow-xl group-hover:shadow-violet-300/50 group-focus:border-solid group-focus:border-violet-600">
        {/* Brillo que cruza el botón */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-violet-200/80 to-transparent transition-all duration-700 group-hover:left-[120%] group-focus:left-[120%] motion-reduce:hidden" />

        <span aria-hidden="true" className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-xl transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110 group-focus:rotate-12">
          🪙
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="block text-sm font-extrabold text-zinc-900">Calificar Puntos</span>
          <span className="block text-xs text-zinc-500 group-hover:hidden group-focus:hidden">Para kioscos, minimercados y despensas</span>
          <span className="hidden text-xs font-semibold text-violet-700 group-hover:block group-focus:block">Cada compra suma puntos que se canjean</span>
        </span>
        <span className="relative shrink-0 rounded-full bg-violet-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
          Próximamente
        </span>
      </span>
    </button>
  )
}
