import type { ReactNode } from 'react'

/** Acima disto o contador mostra `9+`, para não crescer sobre o ícone. */
const LIMIT = 9

/**
 * Contador no canto de um ícone ou botão. É só visual: quem usa deve dizer o número
 * também no nome acessível. Com zero, aparece só o conteúdo.
 */
export function CountBadge({ count, children }: { count: number; children: ReactNode }) {
  return (
    <span className="relative inline-flex">
      {children}
      {count > 0 && (
        <span
          aria-hidden="true"
          className="tabular pointer-events-none absolute -top-1 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-yellow-wheat px-1 text-label-sm text-gray-ink"
        >
          {count > LIMIT ? `${LIMIT}+` : count}
        </span>
      )}
    </span>
  )
}
