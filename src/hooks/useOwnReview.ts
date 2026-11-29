import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth'
import {
  createReview,
  deleteReview,
  findOwnReview,
  updateReview,
  type ReviewInput,
  type ReviewTarget,
} from '../services/ownReviews'
import { useApiMutation } from './useApiMutation'

export const ownReviewKey = (userId: string | undefined, { kind, id }: ReviewTarget) =>
  ['own-review', userId, kind, id] as const

/**
 * Tudo o que mostra a nota ou as avaliações do item: a página dele, os catálogos, os
 * destaques da home e o roteiro das viagens.
 */
function affectedKeys({ kind, id }: ReviewTarget): QueryKey[] {
  const catalog = kind === 'destination' ? [['destinations']] : [['activities'], ['reviews']]
  return [...catalog, ['catalog', kind, id]]
}

/** A avaliação da pessoa logada para um item. Só busca com alguém logado. */
export function useOwnReview(target: ReviewTarget) {
  const { user } = useAuth()

  return useQuery({
    queryKey: ownReviewKey(user?.id, target),
    queryFn: () => findOwnReview(target, user!.id),
    enabled: Boolean(user),
  })
}

/**
 * Publica, edita ou exclui a avaliação. Depois, a nota média e as listas são buscadas de
 * novo. Cada formulário usa o seu, para um erro antigo não reaparecer.
 */
export function useReviewMutations(target: ReviewTarget) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const invalidateKeys = [ownReviewKey(user?.id, target), ...affectedKeys(target)]

  /** Busca tudo de novo, quando a avaliação foi feita em outro lugar (409). */
  const reload = () =>
    Promise.all(invalidateKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))

  const save = useApiMutation({
    mutationFn: ({ reviewId, input }: { reviewId?: string; input: ReviewInput }) =>
      reviewId ? updateReview(target.kind, reviewId, input) : createReview(target, input),
    invalidateKeys,
  })

  const remove = useApiMutation({
    mutationFn: (reviewId: string) => deleteReview(target.kind, reviewId),
    invalidateKeys,
  })

  return { save, remove, reload }
}
