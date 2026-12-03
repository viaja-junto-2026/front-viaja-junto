import type { FormEvent } from 'react'
import { useFormFields } from '../../hooks/useFormFields'
import { ApiError } from '../../services/apiError'
import type { ReviewInput } from '../../services/ownReviews'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { RatingInput } from '../ui/RatingInput'
import { Textarea } from '../ui/Textarea'

/** O limite da API para o comentário. */
export const COMMENT_LIMIT = 2000

const FIELDS = ['rating', 'comment'] as const

type ReviewFormProps = {
  /** A avaliação que está sendo editada. */
  initialValues?: ReviewInput
  submitLabel: string
  submitting?: boolean
  /** Erro da última tentativa de salvar. */
  error?: unknown
  /** Mensagens para erros da API que têm uma explicação própria, por status. */
  messages?: Record<number, string>
  onSubmit: (input: ReviewInput) => void
  onCancel?: () => void
}

/** Nota de 1 a 5 e comentário opcional, para publicar ou editar uma avaliação. */
export function ReviewForm({
  initialValues,
  submitLabel,
  submitting = false,
  error,
  messages = {},
  onSubmit,
  onCancel,
}: ReviewFormProps) {
  const explained = error instanceof ApiError ? messages[error.status] : undefined
  const { values, formRef, generalError, errorOf, change, check } = useFormFields({
    initialValues: {
      rating: initialValues?.rating ?? (null as number | null),
      comment: initialValues?.comment ?? '',
    },
    error: explained ? undefined : error,
    fields: FIELDS,
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const valid = check({
      rating: values.rating === null ? 'Escolha uma nota.' : undefined,
      comment:
        values.comment.trim().length > COMMENT_LIMIT
          ? `O comentário pode ter até ${COMMENT_LIMIT} caracteres.`
          : undefined,
    })
    if (valid) onSubmit({ rating: values.rating!, comment: values.comment.trim() || null })
  }

  const alert = explained ?? generalError

  return (
    <form
      ref={formRef}
      noValidate
      aria-label="Sua avaliação"
      onSubmit={handleSubmit}
      className="flex flex-col gap-4"
    >
      <RatingInput
        label="Sua nota"
        value={values.rating}
        error={errorOf('rating')}
        onChange={(rating) => change('rating', rating)}
      />
      <Textarea
        label="Comentário"
        rows={4}
        placeholder="Conte como foi. O que vale a pena? O que faria diferente?"
        helperText={`Opcional. ${values.comment.length} de ${COMMENT_LIMIT} caracteres.`}
        value={values.comment}
        error={errorOf('comment')}
        onChange={(event) => change('comment', event.target.value)}
      />
      {alert && <Alert variant="error">{alert}</Alert>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" variant="solid" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
