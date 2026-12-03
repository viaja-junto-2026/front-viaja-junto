import { afterEach, describe, expect, it, vi } from 'vitest'
import { makePaginationMeta } from '../test/reviews'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

const page = (data: unknown[], hasNext = false) =>
  jsonResponse({ data, meta: makePaginationMeta({ hasNext }) })

async function load(fetchMock: ReturnType<typeof vi.fn>) {
  vi.stubEnv('VITE_API_URL', 'http://api.test')
  vi.stubGlobal('fetch', fetchMock)
  return import('./ownReviews')
}

const request = (fetchMock: ReturnType<typeof vi.fn>, call = 0) =>
  fetchMock.mock.calls[call][0] as Request

const path = (fetchMock: ReturnType<typeof vi.fn>, call = 0) =>
  new URL(request(fetchMock, call).url).pathname + new URL(request(fetchMock, call).url).search

const targets = [
  ['destination', '/api/destination-reviews', 'destinationId'],
  ['activity', '/api/reviews', 'activityId'],
] as const

describe('own review services', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it.each(targets)('looks for my %s review page by page', async (kind, url, param) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(page([{ id: 'r1', userId: 'other' }], true))
      .mockResolvedValueOnce(page([{ id: 'r2', userId: 'me' }], true))
    const { findOwnReview } = await load(fetchMock)

    await expect(findOwnReview({ kind, id: 'x' }, 'me')).resolves.toMatchObject({ id: 'r2' })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(path(fetchMock, 1)).toBe(`${url}?page=2&limit=100&${param}=x`)
  })

  it('returns null when no page has my review', async () => {
    const fetchMock = vi.fn().mockResolvedValue(page([{ id: 'r1', userId: 'other' }]))
    const { findOwnReview } = await load(fetchMock)

    await expect(findOwnReview({ kind: 'activity', id: 'x' }, 'me')).resolves.toBeNull()
  })

  it.each(targets)('creates, edits and deletes a %s review', async (kind, url, param) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: 'r1' }, 201))
      .mockResolvedValueOnce(jsonResponse({ id: 'r1' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    const { createReview, updateReview, deleteReview } = await load(fetchMock)

    await createReview({ kind, id: 'x' }, { rating: 5, comment: 'Lindo' })
    await updateReview(kind, 'r1', { rating: 4, comment: null })
    await deleteReview(kind, 'r1')

    expect(
      [0, 1, 2].map((call) => `${request(fetchMock, call).method} ${path(fetchMock, call)}`),
    ).toEqual([`POST ${url}`, `PATCH ${url}/r1`, `DELETE ${url}/r1`])
    await expect(request(fetchMock, 0).json()).resolves.toEqual({
      rating: 5,
      comment: 'Lindo',
      [param]: 'x',
    })
    // Na edição, o `null` segue para a API apagar o comentário.
    await expect(request(fetchMock, 1).json()).resolves.toEqual({ rating: 4, comment: null })
  })

  it('leaves an empty comment out when creating', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: 'r1' }, 201))
    const { createReview } = await load(fetchMock)

    await createReview({ kind: 'activity', id: 'x' }, { rating: 3, comment: null })

    await expect(request(fetchMock).json()).resolves.toEqual({ rating: 3, activityId: 'x' })
  })

  it.each([401, 403, 409])('throws an ApiError on a %i', async (status) => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ message: 'x' }, status))
    const { createReview } = await load(fetchMock)

    await expect(
      createReview({ kind: 'destination', id: 'x' }, { rating: 1, comment: null }),
    ).rejects.toMatchObject({ status })
  })
})
