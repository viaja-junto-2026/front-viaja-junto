import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../auth/authContext'
import { AppBar } from '../components/layout/AppBar'
import { BottomNav } from '../components/layout/BottomNav'
import { CountBadge } from '../components/ui/CountBadge'
import { ApiError } from '../services/apiError'
import {
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type Notification,
} from '../services/notifications'
import { makeAuthValue, testUser } from '../test/auth'
import { makeNotification } from '../test/notifications'
import { createTestQueryClient } from '../test/query'
import { makePaginationMeta } from '../test/reviews'
import NotificationsPage from './NotificationsPage'

vi.mock('../services/notifications', () => ({
  listNotifications: vi.fn(),
  getUnreadCount: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}))

const page = (data: Notification[], totalPages = 1) => ({
  data,
  meta: makePaginationMeta({
    total: data.length,
    totalPages,
    hasNext: totalPages > 1,
  }),
})

const unreadOne = makeNotification()
const readOne = makeNotification({
  id: 'n2',
  tripId: 't2',
  type: 'BUDGET_CHANGED',
  payload: { tripName: 'Floripa', actorName: 'Caio', action: 'updated' },
  read: true,
  readAt: '2026-11-28T10:00:00.000Z',
})

function renderAt(path = '/notifications', auth: Partial<AuthContextValue> = {}) {
  const router = createMemoryRouter(
    [
      {
        path: '/notifications',
        element: <NotificationsPage />,
      },
      { path: '/trips/:id', element: <p>página da viagem</p> },
      {
        path: '/bars',
        element: (
          <>
            <AppBar />
            <BottomNav />
          </>
        ),
      },
    ],
    { initialEntries: [path] },
  )
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <AuthContext.Provider value={makeAuthValue(auth)}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return router
}

const list = () => screen.findByRole('list', { name: 'Lista de avisos' })
const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listNotifications).mockResolvedValue(page([unreadOne, readOne]))
  vi.mocked(getUnreadCount).mockResolvedValue(1)
  vi.mocked(markNotificationRead).mockResolvedValue(undefined)
  vi.mocked(markAllNotificationsRead).mockResolvedValue(undefined)
})

describe('NotificationsPage states', () => {
  it('shows a loading skeleton', () => {
    vi.mocked(listNotifications).mockReturnValue(new Promise(() => {}))
    renderAt()

    expect(screen.getByRole('status')).toHaveTextContent('Carregando avisos')
  })

  it('shows the error with retry', async () => {
    vi.mocked(listNotifications).mockRejectedValueOnce(ApiError.fromResponse(500))
    renderAt()
    expect(await screen.findByRole('alert')).toHaveTextContent('O servidor está com problemas.')

    await userEvent.click(button('Tentar de novo'))

    expect(await list()).toBeInTheDocument()
  })

  it('shows the empty state', async () => {
    vi.mocked(listNotifications).mockResolvedValue(page([]))
    renderAt()

    expect(
      await screen.findByRole('heading', { name: 'Nenhum aviso por aqui' }),
    ).toBeInTheDocument()
  })
})

describe('NotificationsPage list', () => {
  it('shows what changed, where and when, marking what is new', async () => {
    renderAt()
    const [first, second] = within(await list()).getAllByRole('listitem')

    expect(first).toHaveTextContent('Bia adicionou uma atividade ao roteiro.')
    expect(first).toHaveTextContent('Eurotrip 2027')
    expect(first.querySelector('time')).toHaveAttribute('dateTime', unreadOne.createdAt)
    expect(within(first).getByText('Novo')).toBeInTheDocument()
    expect(within(first).getByRole('link', { name: 'Ver viagem' })).toHaveAttribute(
      'href',
      '/trips/t1',
    )
    expect(second).toHaveTextContent('Caio alterou o orçamento.')
    expect(within(second).queryByText('Novo')).not.toBeInTheDocument()
    expect(within(second).queryByRole('button')).not.toBeInTheDocument()
    expect(await screen.findByText('1 não lido')).toBeInTheDocument()
  })

  it('has no trip link when the person was removed from it', async () => {
    vi.mocked(listNotifications).mockResolvedValue(
      page([
        makeNotification({
          type: 'MEMBER_REMOVED',
          payload: { tripName: 'Floripa', actorName: 'Bia', subjectId: testUser.id },
        }),
      ]),
    )
    renderAt()

    expect(await list()).toHaveTextContent('Bia removeu você da viagem.')
    expect(screen.queryByRole('link', { name: 'Ver viagem' })).not.toBeInTheDocument()
  })

  it('marks one as read and updates the list and the count', async () => {
    renderAt()
    await list()
    await screen.findByText('1 não lido')
    vi.mocked(getUnreadCount).mockResolvedValue(0)
    vi.mocked(listNotifications).mockResolvedValue(page([{ ...unreadOne, read: true }]))

    await userEvent.click(button('Marcar como lido'))

    expect(await screen.findByText('Tudo lido')).toBeInTheDocument()
    expect(vi.mocked(markNotificationRead).mock.calls[0][0]).toBe('n1')
    expect(screen.queryByText('Novo')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Marcar todos como lidos' }),
    ).not.toBeInTheDocument()
  })

  it('marks all as read', async () => {
    renderAt()
    await list()
    vi.mocked(getUnreadCount).mockResolvedValue(0)

    await userEvent.click(await screen.findByRole('button', { name: 'Marcar todos como lidos' }))

    expect(await screen.findByText('Tudo lido')).toBeInTheDocument()
    expect(markAllNotificationsRead).toHaveBeenCalledTimes(1)
  })

  it('explains a failure to mark, keeping the list', async () => {
    vi.mocked(markNotificationRead).mockRejectedValue(ApiError.fromResponse(404))
    renderAt()
    await list()

    await userEvent.click(button('Marcar como lido'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não encontramos')
    expect(await list()).toBeInTheDocument()
  })

  it('counts opening the trip as reading it', async () => {
    const router = renderAt()
    const [first] = within(await list()).getAllByRole('listitem')

    await userEvent.click(within(first).getByRole('link', { name: 'Ver viagem' }))

    expect(router.state.location.pathname).toBe('/trips/t1')
    await waitFor(() => expect(markNotificationRead).toHaveBeenCalled())
  })

  it('does not mark again what was already read', async () => {
    renderAt()
    const items = within(await list()).getAllByRole('listitem')

    await userEvent.click(within(items[1]).getByRole('link', { name: 'Ver viagem' }))

    expect(markNotificationRead).not.toHaveBeenCalled()
  })

  it('goes through the pages', async () => {
    vi.mocked(listNotifications).mockResolvedValue(page([unreadOne], 2))
    renderAt()
    await list()

    await userEvent.click(button('Próxima'))

    await waitFor(() => expect(listNotifications).toHaveBeenLastCalledWith({ page: 2, limit: 10 }))
  })
})

describe('unread badge', () => {
  it('shows the count on the bell and on the mobile bar', async () => {
    vi.mocked(getUnreadCount).mockResolvedValue(3)
    renderAt('/bars')

    const bell = await screen.findByRole('link', { name: 'Notificações: 3 não lidos' })
    expect(bell).toHaveAttribute('href', '/notifications')
    expect(screen.getByRole('link', { name: /Avisos.*3 não lidos/ })).toBeInTheDocument()
    expect(screen.getAllByText('3')).toHaveLength(2)
  })

  it('shows no number when everything is read', async () => {
    vi.mocked(getUnreadCount).mockResolvedValue(0)
    renderAt('/bars')
    await waitFor(() => expect(getUnreadCount).toHaveBeenCalled())

    expect(screen.getByRole('link', { name: 'Notificações' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Avisos' })).toBeInTheDocument()
  })

  it('asks for nothing without a signed-in user', () => {
    renderAt('/bars', { status: 'unauthenticated', user: null })

    expect(getUnreadCount).not.toHaveBeenCalled()
  })

  it('checks again when the person changes page', async () => {
    const router = renderAt('/bars')
    await waitFor(() => expect(getUnreadCount).toHaveBeenCalledTimes(1))

    await router.navigate('/bars?outra')
    await router.navigate('/notifications')

    await waitFor(() => expect(vi.mocked(getUnreadCount).mock.calls.length).toBeGreaterThan(1))
  })

  it('caps a large number', () => {
    render(
      <CountBadge count={25}>
        <span>sino</span>
      </CountBadge>,
    )

    expect(screen.getByText('9+')).toHaveAttribute('aria-hidden', 'true')
  })
})
