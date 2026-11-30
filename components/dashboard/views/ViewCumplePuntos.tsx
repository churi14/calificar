'use client'

import React from 'react'
import { birthdayLabel, daysUntilBirthday } from '@/lib/birthdays'
import type { Card } from '@/types/dashboard'

/** Cumpleaños para un negocio de puntos: el aviso es para el comercio, así le ofrece algo cuando pase */
export default function ViewCumplePuntos({ cards }: { cards: Card[] }) {
  const upcoming = cards
    .flatMap(c => {
      const days = daysUntilBirthday(c.birth_date)
      return days !== null && days <= 7 ? [{ ...c, days }] : []
    })
    .sort((a, b) => a.days - b.days)
  const withDate = cards.filter(c => c.birth_date).length

  return (
    <div className="p-4 md:p-8 w-full max-w-3xl">
      <h1 className="text-2xl font-extrabold text-zinc-900 mb-1">Cumpleaños</h1>
      <p className="text-sm text-zinc-500 mb-6">
        Cuando venga a comprar en su día, la caja te avisa para que le ofrezcas algo. El cliente no necesita celular.
      </p>

      {upcoming.length === 0 ? (
        <p className="rounded-2xl border border-zinc-100 bg-white p-8 text-center text-sm text-zinc-400">Nadie cumple en los próximos 7 días.</p>
      ) : (
        <ul className="rounded-2xl border border-zinc-100 bg-white divide-y divide-zinc-100">
          {upcoming.map(c => (
            <li key={c.id} className={`flex items-center justify-between gap-3 px-5 py-4 ${c.days === 0 ? 'bg-pink-50' : ''}`}>
              <div className="min-w-0">
                <p className="font-bold text-zinc-900">{c.days === 0 ? '🎂 ' : ''}{c.name}</p>
                <p className="text-xs text-zinc-500">
                  {c.days === 0 ? 'Cumple hoy' : c.days === 1 ? 'Cumple mañana' : `Cumple el ${birthdayLabel(c.birth_date!)} (en ${c.days} días)`}
                  {c.dni ? ` · DNI ${c.dni}` : ''}
                </p>
              </div>
              {c.phone && (
                <a
                  href={`https://wa.me/549${c.phone.replace(/\D/g, '').replace(/^(549|54)/, '')}?text=${encodeURIComponent(`¡Feliz cumpleaños, ${(c.name ?? '').split(' ')[0]}! Pasá por el local que tenemos algo para vos 🎁`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                >
                  Saludar por WhatsApp
                </a>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-zinc-400 mt-4">
        {withDate} de {cards.length} clientes tienen cargado el cumpleaños. Se carga al registrarlos o desde la caja cuando vuelven.
      </p>
    </div>
  )
}
