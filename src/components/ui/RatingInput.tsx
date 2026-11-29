import { CircleAlert, Star } from 'lucide-react'
import { useId, useState } from 'react'

const MAX = 5
const descriptions = ['Ruim', 'Fraco', 'Bom', 'Muito bom', 'Excelente']

const starsLabel = (value: number) => (value === 1 ? '1 estrela' : `${value} estrelas`)

type RatingInputProps = {
  label: string
  /** Nota escolhida, de 1 a 5; `null` enquanto nada foi escolhido. */
  value: number | null
  onChange: (value: number) => void
  error?: string
}

/**
 * Escolha da nota em estrelas. Por baixo são botões de opção nativos: as setas trocam a
 * nota pelo teclado e leitores de tela anunciam cada opção. Ao passar o mouse, as
 * estrelas mostram a nota que será escolhida.
 */
export function RatingInput({ label, value, onChange, error }: RatingInputProps) {
  const name = useId()
  const messageId = `${name}-message`
  const [hovered, setHovered] = useState<number | null>(null)
  const shown = hovered ?? value ?? 0

  return (
    <fieldset className="flex flex-col gap-1" aria-describedby={error ? messageId : undefined}>
      <legend className="text-label-md text-gray-ink">{label}</legend>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex" onMouseLeave={() => setHovered(null)}>
          {Array.from({ length: MAX }, (_, index) => index + 1).map((star) => (
            <label key={star} className="cursor-pointer" onMouseEnter={() => setHovered(star)}>
              <input
                type="radio"
                name={name}
                value={star}
                checked={value === star}
                onChange={() => onChange(star)}
                aria-label={starsLabel(star)}
                aria-invalid={error ? true : undefined}
                className="peer sr-only"
              />
              {/* A área de toque tem 44 px. */}
              <span className="flex size-11 items-center justify-center rounded-xs peer-focus-visible:outline-2 peer-focus-visible:outline-red-ruby">
                <Star
                  aria-hidden="true"
                  size={32}
                  strokeWidth={1.5}
                  className={star <= shown ? 'text-red-ruby' : 'text-rose-vintage'}
                  fill={star <= shown ? 'currentColor' : 'none'}
                />
              </span>
            </label>
          ))}
        </div>
        {/* Só um reforço visual: o leitor de tela já anuncia a opção escolhida. */}
        <span aria-hidden="true" className="text-body-md text-gray-dim">
          {shown ? descriptions[shown - 1] : 'Toque em uma estrela'}
        </span>
      </div>
      {error && (
        <p id={messageId} className="flex items-start gap-1 text-body-sm text-red-burgundy">
          <CircleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </fieldset>
  )
}
