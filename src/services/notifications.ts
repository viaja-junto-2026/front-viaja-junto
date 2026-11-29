import type { Paginated } from '../types/pagination'
import { apiClient } from './apiClient'
import { unwrap } from './apiError'
import type { components } from './generated/schema'

/** Algo que aconteceu em uma viagem da pessoa, feito por outra. */
export type Notification = components['schemas']['NotificationResponseDto']

export type NotificationType = Notification['type']

/** Os avisos da pessoa logada: os não lidos primeiro e, depois, os mais novos. */
export async function listNotifications({
  page,
  limit,
}: {
  page: number
  limit: number
}): Promise<Paginated<Notification>> {
  const { data, meta } = unwrap(
    await apiClient.GET('/api/notifications', { params: { query: { page, limit } } }),
  )
  return { data, meta }
}

/** Quantos avisos ainda não foram lidos, para o contador do sino. */
export async function getUnreadCount(): Promise<number> {
  const { unread } = unwrap(await apiClient.GET('/api/notifications/unread-count'))
  return unread
}

export async function markNotificationRead(id: string): Promise<void> {
  unwrap(await apiClient.PATCH('/api/notifications/{id}/read', { params: { path: { id } } }))
}

export async function markAllNotificationsRead(): Promise<void> {
  unwrap(await apiClient.PATCH('/api/notifications/read-all'))
}
