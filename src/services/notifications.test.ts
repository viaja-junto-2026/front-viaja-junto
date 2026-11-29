import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeNotification } from '../test/notifications'
import { makePaginationMeta } from '../test/reviews'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

async function load(fetchMock: ReturnType<typeof vi.fn>) {
  vi.stubEnv('VITE_API_URL', 'http://api.test')
  vi.stubGlobal('fetch', fetchMock)
  return import('./notifications')
}

const request = (fetchMock: ReturnType<typeof vi.fn>, call = 0) =>
  fetchMock.mock.calls[call][0] as Request

describe('notification services', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('lists a page of notifications', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ data: [makeNotification()], meta: makePaginationMeta({ total: 1 }) }),
      )
    const { listNotifications } = await load(fetchMock)

    await expect(listNotifications({ page: 2, limit: 10 })).resolves.toMatchObject({
      data: [{ id: 'n1' }],
      meta: { total: 1 },
    })
    expect(request(fetchMock).url).toBe('http://api.test/api/notifications?page=2&limit=10')
  })

  it('reads the unread count', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ unread: 3 }))
    const { getUnreadCount } = await load(fetchMock)

    await expect(getUnreadCount()).resolves.toBe(3)
    expect(request(fetchMock).url).toBe('http://api.test/api/notifications/unread-count')
  })

  it('marks one and all as read', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(makeNotification({ read: true })))
      .mockResolvedValueOnce(jsonResponse({ updated: 2 }))
    const { markNotificationRead, markAllNotificationsRead } = await load(fetchMock)

    await markNotificationRead('n1')
    await markAllNotificationsRead()

    const sent = [0, 1].map((call) => {
      const { method, url } = request(fetchMock, call)
      return `${method} ${url.replace('http://api.test', '')}`
    })
    expect(sent).toEqual(['PATCH /api/notifications/n1/read', 'PATCH /api/notifications/read-all'])
  })

  it.each([401, 404])('throws an ApiError on a %i', async (status) => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ message: 'x' }, status))
    const { markNotificationRead } = await load(fetchMock)

    await expect(markNotificationRead('n1')).rejects.toMatchObject({ status })
  })
})
