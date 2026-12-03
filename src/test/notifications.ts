import type { Notification } from '../services/notifications'

/** Aviso para os testes: alguém adicionou uma atividade. */
export function makeNotification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'n1',
    tripId: 't1',
    type: 'ACTIVITY_ADDED',
    actorId: 'bia',
    payload: { tripName: 'Eurotrip 2027', actorName: 'Bia', subjectId: 'a1' },
    read: false,
    readAt: null,
    createdAt: '2026-11-29T14:30:00.000Z',
    ...overrides,
  }
}
