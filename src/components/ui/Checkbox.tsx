import type { InputHTMLAttributes, ReactNode } from 'react'
import { focusRing } from './focus'

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'children'> & {
  /** O texto ao lado da caixa: clicar nele também marca e desmarca. */
  label: ReactNode
}

/** Caixa de seleção com o rótulo ao lado e área de toque de pelo menos 44 px de altura. */
export function Checkbox({ label, className, ...rest }: CheckboxProps) {
  return (
    <label
      className={`flex min-h-11 items-center gap-3 text-body-md text-gray-ink ${className ?? ''}`.trim()}
    >
      <input
        type="checkbox"
        className={`size-5 shrink-0 accent-red-ruby disabled:cursor-not-allowed ${focusRing}`}
        {...rest}
      />
      <span className="min-w-0 break-words">{label}</span>
    </label>
  )
}
