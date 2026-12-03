import { describe, expect, it } from 'vitest'
import type { NotificationType } from '../services/notifications'
import { makeNotification } from '../test/notifications'
import { formatDateTime } from './format'
import { describeNotification, lostAccessIds } from './notifications'
import { describeUnread } from './unread'

const describeType = (type: NotificationType, details: Record<string, string> = {}) =>
  describeNotification(
    makeNotification({
      type,
      payload: { tripName: 'Eurotrip', actorName: 'Bia', subjectId: 'x', ...details },
    }),
    'me',
  )

describe('describeNotification', () => {
  it.each<[NotificationType, Record<string, string>, string, string]>([
    ['MEMBER_JOINED', { subjectId: 'bia' }, 'Bia entrou na viagem.', 'members'],
    ['MEMBER_JOINED', { subjectId: 'me' }, 'Bia adicionou você à viagem.', 'members'],
    ['MEMBER_JOINED', {}, 'Bia adicionou uma pessoa à viagem.', 'members'],
    ['MEMBER_REMOVED', {}, 'Bia removeu uma pessoa da viagem.', 'members'],
    [
      'MEMBER_PERMISSION_CHANGED',
      { subjectId: 'me', to: 'EDITOR' },
      'Bia mudou sua permissão para Editor.',
      'members',
    ],
    [
      'MEMBER_PERMISSION_CHANGED',
      { to: 'VIEWER' },
      'Bia mudou a permissão de uma pessoa para Visualizador.',
      'members',
    ],
    ['MEMBER_PERMISSION_CHANGED', {}, 'Bia mudou a permissão de uma pessoa.', 'members'],
    ['DESTINATION_ADDED', {}, 'Bia adicionou um destino ao roteiro.', 'destinations'],
    ['DESTINATION_UPDATED', {}, 'Bia alterou um destino do roteiro.', 'destinations'],
    [
      'DESTINATION_UPDATED',
      { action: 'reordered' },
      'Bia mudou a ordem dos destinos.',
      'destinations',
    ],
    ['DESTINATION_REMOVED', {}, 'Bia removeu um destino do roteiro.', 'destinations'],
    ['ACTIVITY_ADDED', {}, 'Bia adicionou uma atividade ao roteiro.', 'activities'],
    ['ACTIVITY_UPDATED', {}, 'Bia alterou uma atividade do roteiro.', 'activities'],
    ['ACTIVITY_REMOVED', {}, 'Bia removeu uma atividade do roteiro.', 'activities'],
    ['BUDGET_CHANGED', { action: 'created' }, 'Bia definiu o orçamento.', 'budget'],
    ['BUDGET_CHANGED', { action: 'updated' }, 'Bia alterou o orçamento.', 'budget'],
    ['BUDGET_CHANGED', { action: 'removed' }, 'Bia excluiu o orçamento.', 'budget'],
    ['BUDGET_CHANGED', {}, 'Bia mudou o orçamento.', 'budget'],
    [
      'TRIP_STATUS_CHANGED',
      { to: 'CONFIRMED' },
      'Bia mudou o status da viagem para Confirmada.',
      'status',
    ],
    ['TRIP_STATUS_CHANGED', {}, 'Bia mudou o status da viagem.', 'status'],
    ['SOMETHING_NEW' as NotificationType, {}, 'Bia fez uma mudança na viagem.', 'status'],
  ])('explains %s %o', (type, details, message, category) => {
    expect(describeType(type, details)).toEqual({
      message,
      category,
      tripName: 'Eurotrip',
      canOpenTrip: true,
    })
  })

  it('does not offer the trip to someone who was removed from it', () => {
    expect(describeType('MEMBER_REMOVED', { subjectId: 'me' })).toMatchObject({
      message: 'Bia removeu você da viagem.',
      canOpenTrip: false,
    })
  })

  it('copes with a deleted account and a payload without names', () => {
    const text = describeNotification(
      makeNotification({ actorId: null, payload: { tripName: null, actorName: null } }),
      undefined,
    )

    expect(text.message).toBe('Alguém adicionou uma atividade ao roteiro.')
    expect(text.tripName).toBe('Viagem')
  })
})

describe('lostAccessIds', () => {
  const at = (id: string, createdAt: string, overrides = {}) =>
    makeNotification({ id, createdAt, ...overrides })
  const removal = (subjectId: string) => ({
    type: 'MEMBER_REMOVED' as const,
    payload: { tripName: 'Eurotrip', actorName: 'Bia', subjectId },
  })

  it('covers the removal and what came before it, only for that trip', () => {
    const items = [
      at('rejoined', '2026-11-30T10:00:00.000Z'),
      at('removal', '2026-11-29T10:00:00.000Z', removal('me')),
      at('before', '2026-11-28T10:00:00.000Z'),
      at('other-trip', '2026-11-28T10:00:00.000Z', { tripId: 't2' }),
    ]

    expect([...lostAccessIds(items, 'me')].sort()).toEqual(['before', 'removal'])
  })

  it('ignores the removal of someone else', () => {
    const items = [at('removal', '2026-11-29T10:00:00.000Z', removal('caio'))]

    expect(lostAccessIds(items, 'me').size).toBe(0)
  })
})

describe('notification formatting', () => {
  it('writes the unread count in the singular or the plural', () => {
    expect(describeUnread(1)).toBe('1 não lido')
    expect(describeUnread(12)).toBe('12 não lidos')
  })

  it('shows an instant with day and time in the local time zone', () => {
    const local = new Date(2026, 10, 29, 14, 5)

    expect(formatDateTime(local)).toBe('29 nov. 2026, 14:05')
    expect(formatDateTime('x')).toBe('—')
  })
})
