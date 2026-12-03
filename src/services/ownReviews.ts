import { apiClient } from './apiClient'
import { unwrap } from './apiError'

/** O que está sendo avaliado: um destino ou uma atividade do catálogo. */
export type ReviewTarget = { kind: 'destination' | 'activity'; id: string }

/** O que a pessoa preenche. Sem comentário, `null`. */
export type ReviewInput = { rating: number; comment: string | null }

/** Os campos comuns às avaliações de destino e de atividade. */
export type OwnReview = ReviewInput & { id: string; userId: string; createdAt: string }

/** O maior tamanho de página que a API aceita. */
const PAGE_SIZE = 100

async function listPage({ kind, id }: ReviewTarget, page: number) {
  const query = { page, limit: PAGE_SIZE }
  return kind === 'destination'
    ? unwrap(
        await apiClient.GET('/api/destination-reviews', {
          params: { query: { ...query, destinationId: id } },
        }),
      )
    : unwrap(
        await apiClient.GET('/api/reviews', { params: { query: { ...query, activityId: id } } }),
      )
}

/**
 * A avaliação que a pessoa fez, ou `null`. A API não filtra por autor, então é preciso
 * procurar nas páginas da lista.
 */
export async function findOwnReview(
  target: ReviewTarget,
  userId: string,
): Promise<OwnReview | null> {
  for (let page = 1; ; page += 1) {
    const { data, meta } = await listPage(target, page)
    const found = data.find((review) => review.userId === userId)
    if (found) return found
    if (!meta.hasNext) return null
  }
}

/**
 * Publica a avaliação. Lança `ApiError`: 401, 403 (destino sem viagem concluída),
 * 409 (já avaliou) e 422.
 */
export async function createReview(
  { kind, id }: ReviewTarget,
  { rating, comment }: ReviewInput,
): Promise<OwnReview> {
  // Na criação, o comentário vazio fica de fora.
  const content = { rating, ...(comment && { comment }) }
  return kind === 'destination'
    ? unwrap(
        await apiClient.POST('/api/destination-reviews', {
          body: { ...content, destinationId: id },
        }),
      )
    : unwrap(await apiClient.POST('/api/reviews', { body: { ...content, activityId: id } }))
}

/** Edita a própria avaliação. Um comentário `null` apaga o que havia. */
export async function updateReview(
  kind: ReviewTarget['kind'],
  reviewId: string,
  input: ReviewInput,
): Promise<OwnReview> {
  // O contrato não declara, mas a API aceita `null` para apagar o comentário.
  const body = input as { rating: number; comment?: string }
  const params = { path: { id: reviewId } }
  return kind === 'destination'
    ? unwrap(await apiClient.PATCH('/api/destination-reviews/{id}', { params, body }))
    : unwrap(await apiClient.PATCH('/api/reviews/{id}', { params, body }))
}

/** Exclui a própria avaliação. Lança `ApiError`. */
export async function deleteReview(kind: ReviewTarget['kind'], reviewId: string): Promise<void> {
  const params = { path: { id: reviewId } }
  unwrap(
    kind === 'destination'
      ? await apiClient.DELETE('/api/destination-reviews/{id}', { params })
      : await apiClient.DELETE('/api/reviews/{id}', { params }),
  )
}
