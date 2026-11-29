import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useAuth } from '../auth/useAuth'
import {
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications'
import { useApiMutation } from './useApiMutation'
import { usePaginatedQuery } from './usePaginatedQuery'

/** A API não envia avisos na hora: o app pergunta de tempos em tempos. */
export const NOTIFICATIONS_REFRESH_MS = 60_000

const notificationsKey = (userId: string | undefined) => ['notifications', userId] as const

/** A lista de avisos, por páginas. É buscada de novo ao abrir e a cada minuto. */
export function useNotifications({ limit = 10 }: { limit?: number } = {}) {
  const { user } = useAuth()

  return usePaginatedQuery({
    queryKey: [...notificationsKey(user?.id), 'list'],
    queryFn: ({ page, limit: pageSize }) => listNotifications({ page, limit: pageSize }),
    initialLimit: limit,
    refreshEvery: NOTIFICATIONS_REFRESH_MS,
  })
}

/**
 * Quantos avisos não lidos há, para o sino e a barra do celular. É conferido ao trocar de
 * página, ao voltar para a janela e a cada minuto. Sem login, não busca nada.
 */
export function useUnreadCount(pathname: string): number {
  const { user } = useAuth()
  const { data, refetch } = useQuery({
    queryKey: [...notificationsKey(user?.id), 'unread'],
    queryFn: getUnreadCount,
    enabled: Boolean(user),
    staleTime: 0,
    refetchInterval: NOTIFICATIONS_REFRESH_MS,
    refetchOnWindowFocus: true,
  })

  const signedIn = Boolean(user)
  useEffect(() => {
    // As duas barras usam este hook: uma busca já em andamento é aproveitada.
    if (signedIn) void refetch({ cancelRefetch: false })
  }, [pathname, signedIn, refetch])

  return user ? (data ?? 0) : 0
}

/** Marca um aviso, ou todos, como lidos, e atualiza a lista e o contador. */
export function useReadNotifications() {
  const { user } = useAuth()
  const invalidateKeys = [notificationsKey(user?.id)]

  const markOne = useApiMutation({ mutationFn: markNotificationRead, invalidateKeys })
  const markAll = useApiMutation<void, void>({
    mutationFn: markAllNotificationsRead,
    invalidateKeys,
  })

  return { markOne, markAll }
}
