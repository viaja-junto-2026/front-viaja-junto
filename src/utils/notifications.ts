/** Transforma um aviso da API em uma frase para a pessoa. */
import type { Notification } from '../services/notifications'
import { memberRoleLabels, tripStatusLabels } from './labels'

export type NotificationCategory = 'members' | 'destinations' | 'activities' | 'budget' | 'status'

export type NotificationText = {
  message: string
  category: NotificationCategory
  tripName: string
  /** `false` quando a pessoa perdeu o acesso: não há para onde levá-la. */
  canOpenTrip: boolean
}

/** Um texto do `payload`, que a API entrega sem tipo definido. */
function read(payload: Notification['payload'], key: string): string | undefined {
  const value = payload[key]
  return typeof value === 'string' && value ? value : undefined
}

const budgetActions: Record<string, string> = {
  created: 'definiu o orçamento.',
  updated: 'alterou o orçamento.',
  removed: 'excluiu o orçamento.',
}

/** O rótulo de um valor da API, como `EDITOR`; `undefined` se não for conhecido. */
const labelOf = (labels: Record<string, string>, value: string | undefined) =>
  value ? labels[value] : undefined

export function describeNotification(
  { type, actorId, payload }: Notification,
  userId: string | undefined,
): NotificationText {
  const subjectId = read(payload, 'subjectId')
  const isAboutMe = Boolean(userId) && subjectId === userId
  const action = read(payload, 'action')
  const to = read(payload, 'to')
  const tripName = read(payload, 'tripName') ?? 'Viagem'

  const text = (
    category: NotificationCategory,
    what: string,
    canOpenTrip = true,
  ): NotificationText => ({
    message: `${read(payload, 'actorName') ?? 'Alguém'} ${what}`,
    category,
    tripName,
    canOpenTrip,
  })

  switch (type) {
    case 'MEMBER_JOINED':
      if (subjectId === actorId) return text('members', 'entrou na viagem.')
      return text(
        'members',
        isAboutMe ? 'adicionou você à viagem.' : 'adicionou uma pessoa à viagem.',
      )
    case 'MEMBER_REMOVED':
      return isAboutMe
        ? text('members', 'removeu você da viagem.', false)
        : text('members', 'removeu uma pessoa da viagem.')
    case 'MEMBER_PERMISSION_CHANGED': {
      const role = labelOf(memberRoleLabels, to)
      const whose = isAboutMe ? 'sua permissão' : 'a permissão de uma pessoa'
      return text('members', `mudou ${whose}${role ? ` para ${role}` : ''}.`)
    }
    case 'DESTINATION_ADDED':
      return text('destinations', 'adicionou um destino ao roteiro.')
    case 'DESTINATION_UPDATED':
      return text(
        'destinations',
        action === 'reordered' ? 'mudou a ordem dos destinos.' : 'alterou um destino do roteiro.',
      )
    case 'DESTINATION_REMOVED':
      return text('destinations', 'removeu um destino do roteiro.')
    case 'ACTIVITY_ADDED':
      return text('activities', 'adicionou uma atividade ao roteiro.')
    case 'ACTIVITY_UPDATED':
      return text('activities', 'alterou uma atividade do roteiro.')
    case 'ACTIVITY_REMOVED':
      return text('activities', 'removeu uma atividade do roteiro.')
    case 'BUDGET_CHANGED':
      return text('budget', budgetActions[action ?? ''] ?? 'mudou o orçamento.')
    case 'TRIP_STATUS_CHANGED': {
      const status = labelOf(tripStatusLabels, to)
      return text('status', `mudou o status da viagem${status ? ` para ${status}` : ''}.`)
    }
    // Um tipo novo no back-end não deixa o aviso em branco.
    default:
      return text('status', 'fez uma mudança na viagem.')
  }
}

/**
 * Os avisos cujo link não leva mais a lugar nenhum: os de uma viagem da qual a pessoa foi
 * removida depois. Olha só os avisos carregados, na mesma página.
 */
export function lostAccessIds(
  notifications: Notification[],
  userId: string | undefined,
): Set<string> {
  const removals = notifications.filter(
    (item) => item.type === 'MEMBER_REMOVED' && !describeNotification(item, userId).canOpenTrip,
  )

  return new Set(
    notifications
      .filter((item) =>
        removals.some(
          (removal) => removal.tripId === item.tripId && removal.createdAt >= item.createdAt,
        ),
      )
      .map((item) => item.id),
  )
}
