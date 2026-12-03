import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import { useOwnReview, useReviewMutations } from '../../hooks/useOwnReview'
import { ApiError } from '../../services/apiError'
import type { ReviewInput, ReviewTarget } from '../../services/ownReviews'
import { getErrorMessage } from '../../utils/errorMessages'
import { ErrorState } from '../feedback/ErrorState'
import { LoadingSkeleton } from '../feedback/LoadingSkeleton'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { Card, CardTitle } from '../ui/Card'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { OwnReviewCard } from './OwnReviewCard'
import { ReviewForm } from './ReviewForm'
import { SignInToReview } from './SignInToReview'

const texts: Record<
  ReviewTarget['kind'],
  { title: string; hint: string; messages: Record<number, string> }
> = {
  destination: {
    title: 'Avalie este destino',
    hint: 'Só quem concluiu uma viagem com este destino pode avaliar.',
    messages: {
      403: 'Você só pode avaliar destinos de viagens concluídas.',
      409: 'Você já avaliou este destino.',
    },
  },
  activity: {
    title: 'Avalie esta atividade',
    hint: 'A sua nota ajuda outros grupos a escolher.',
    messages: { 409: 'Você já avaliou esta atividade.' },
  },
}

const notices = {
  published: 'Avaliação publicada.',
  updated: 'Avaliação atualizada.',
  removed: 'Avaliação excluída.',
}

function SignedInReview({ target }: { target: ReviewTarget }) {
  const own = useOwnReview(target)
  // O salvamento fica aqui, e não no formulário: ele sai da tela quando a avaliação
  // aparece, e o aviso de sucesso se perderia.
  const { save, remove, reload } = useReviewMutations(target)
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [notice, setNotice] = useState<keyof typeof notices>()
  const { title, hint, messages } = texts[target.kind]

  if (own.isLoading) {
    return <LoadingSkeleton variant="text" count={3} label="Carregando sua avaliação" />
  }
  if (own.isError) {
    return <ErrorState message={getErrorMessage(own.error)} onRetry={() => void own.refetch()} />
  }

  const review = own.data
  const alreadyReviewed = save.error instanceof ApiError && save.error.status === 409

  function publish(input: ReviewInput) {
    setNotice(undefined)
    save.mutate(
      { reviewId: review?.id, input },
      {
        onSuccess: () => {
          setNotice(review ? 'updated' : 'published')
          setEditing(false)
        },
      },
    )
  }

  function startEditing() {
    save.reset()
    setNotice(undefined)
    setEditing(true)
  }

  return (
    <div className="flex flex-col gap-3">
      {notice && <Alert variant="success">{notices[notice]}</Alert>}

      {review && !editing ? (
        <OwnReviewCard
          review={review}
          onEdit={startEditing}
          onDelete={() => {
            remove.reset()
            setNotice(undefined)
            setConfirming(true)
          }}
        />
      ) : (
        <Card className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <CardTitle>{review ? 'Editar sua avaliação' : title}</CardTitle>
            {!review && <p className="text-body-md text-gray-dim">{hint}</p>}
          </div>
          <ReviewForm
            // A chave limpa o formulário ao passar de edição para uma avaliação nova.
            key={review?.id ?? 'new'}
            initialValues={review ?? undefined}
            submitLabel={review ? 'Salvar alterações' : 'Publicar avaliação'}
            submitting={save.isPending}
            error={save.error}
            messages={messages}
            onSubmit={publish}
            onCancel={
              review
                ? () => {
                    save.reset()
                    setEditing(false)
                  }
                : undefined
            }
          />
          {!review && alreadyReviewed && (
            <div className="self-start">
              <Button
                variant="outline"
                onClick={() => {
                  save.reset()
                  void reload()
                }}
              >
                Ver minha avaliação
              </Button>
            </div>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={confirming}
        title="Excluir sua avaliação?"
        description={
          <div className="flex flex-col gap-3">
            <p>A sua nota sai da média. Não dá para desfazer.</p>
            {remove.isError && <Alert variant="error">{getErrorMessage(remove.error)}</Alert>}
          </div>
        }
        loading={remove.isPending}
        onConfirm={() =>
          remove.mutate(review!.id, {
            onSuccess: () => {
              save.reset()
              setConfirming(false)
              setNotice('removed')
            },
          })
        }
        onCancel={() => setConfirming(false)}
      />
    </div>
  )
}

/**
 * Área de avaliação das páginas de destino e de atividade: o convite para entrar, o
 * formulário ou a avaliação que a pessoa já fez.
 */
export function ReviewComposer({ target }: { target: ReviewTarget }) {
  const { status, user } = useAuth()

  return (
    <div className="w-full max-w-2xl">
      {status === 'loading' ? (
        <LoadingSkeleton variant="text" count={3} label="Carregando sua avaliação" />
      ) : user ? (
        <SignedInReview target={target} />
      ) : (
        <SignInToReview />
      )}
    </div>
  )
}
