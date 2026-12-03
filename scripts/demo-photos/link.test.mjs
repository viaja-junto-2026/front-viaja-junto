import { describe, expect, it, vi } from 'vitest'
import { findTarget, linkPhotos } from './link.mjs'

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers })

const paris = { kind: 'destination', name: 'Paris', url: 'https://example/paris.jpg' }
const louvre = {
  kind: 'activity',
  name: 'Museu do Louvre',
  city: 'Paris',
  url: 'https://example/louvre.jpg',
}
const catalogs = {
  'destination-catalog': [{ id: 'd1', name: 'Paris' }],
  'activity-catalog': [{ id: 'a1', name: 'Museu do Louvre', city: 'Paris' }],
}

/** Uma API de mentira: lista os catálogos e aceita as alterações. */
function api(data = catalogs, patch = () => json({})) {
  return vi.fn(async (url, init) => {
    if (init?.method === 'PATCH') return patch(url, init)
    const resource = new URL(url).pathname.split('/').pop()
    return json({ data: data[resource], meta: { hasNext: false } })
  })
}

const patches = (fetch) => fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH')

const run = (fetch, entries = [paris], options = {}) =>
  linkPhotos({
    apiUrl: 'http://api/api',
    token: 'admin',
    entries,
    fetch,
    wait: vi.fn(),
    log: () => {},
    ...options,
  })

describe('findTarget', () => {
  it('matches the exact name, ignoring case, and the city of activities', () => {
    const items = [
      { id: '1', name: 'Paris Hotel', city: 'Paris' },
      { id: '2', name: 'museu do louvre', city: 'Lens' },
      { id: '3', name: 'Museu do Louvre', city: 'Paris' },
    ]

    expect(findTarget(louvre, items)?.id).toBe('3')
    expect(findTarget(paris, items)).toBeUndefined()
  })
})

describe('linkPhotos', () => {
  it('saves the address of each photo as the admin, without downloading anything', async () => {
    const fetch = api()

    await expect(run(fetch, [paris, louvre])).resolves.toEqual({
      linked: 2,
      skipped: 0,
      failures: [],
    })

    expect(patches(fetch).map(([url, init]) => [url, JSON.parse(init.body)])).toEqual(
      expect.arrayContaining([
        ['http://api/api/destination-catalog/d1', { photoUrl: paris.url }],
        ['http://api/api/activity-catalog/a1', { photoUrl: louvre.url }],
      ]),
    )
    expect(patches(fetch)[0][1].headers.authorization).toBe('Bearer admin')
    // Nada é pedido ao endereço das fotos.
    expect(fetch.mock.calls.every(([url]) => url.startsWith('http://api/api/'))).toBe(true)
  })

  it('reads every page of a catalog', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json({ data: [], meta: { hasNext: true } }))
      .mockResolvedValueOnce(json({ data: [{ id: 'd1', name: 'Paris' }], meta: {} }))
      .mockResolvedValueOnce(json({}))

    await expect(run(fetch)).resolves.toMatchObject({ linked: 1 })

    expect(fetch.mock.calls[1][0]).toBe('http://api/api/destination-catalog?page=2&limit=100')
  })

  it('skips a place that already points to the photo', async () => {
    const fetch = api({ 'destination-catalog': [{ id: 'd1', name: 'Paris', photoUrl: paris.url }] })

    await expect(run(fetch)).resolves.toMatchObject({ linked: 0, skipped: 1 })

    expect(patches(fetch)).toHaveLength(0)
  })

  it('replaces another address, such as a photo that was in the local storage', async () => {
    const old = 'http://localhost:4566/bucket/paris.jpg'
    const fetch = api({ 'destination-catalog': [{ id: 'd1', name: 'Paris', photoUrl: old }] })

    await expect(run(fetch)).resolves.toMatchObject({ linked: 1, skipped: 0 })
  })

  it('keeps a photo uploaded in the app while it still opens', async () => {
    const uploaded = 'http://localhost:4566/bucket/paris.jpg'
    const fetch = api({ 'destination-catalog': [{ id: 'd1', name: 'Paris', photoUrl: uploaded }] })
    const isOnline = vi.fn().mockResolvedValue(true)

    await expect(run(fetch, [paris], { isOnline })).resolves.toMatchObject({ skipped: 1 })

    expect(isOnline).toHaveBeenCalledWith(uploaded)
    expect(patches(fetch)).toHaveLength(0)
  })

  it('waits and tries again when the API asks to slow down', async () => {
    const wait = vi.fn()
    const answers = [json({}, 429, { 'retry-after': '2' }), json({}, 429), json({})]
    const fetch = api(catalogs, () => answers.shift())

    await expect(run(fetch, [paris], { wait })).resolves.toMatchObject({ linked: 1 })

    expect(wait.mock.calls).toEqual([[2000], [15000]])
  })

  it('gives up after several pauses', async () => {
    const fetch = vi.fn().mockImplementation(async () => json({}, 429))

    const { failures } = await run(fetch)

    expect(fetch).toHaveBeenCalledTimes(5)
    expect(failures).toEqual(['Paris: catalog failed with HTTP 429'])
  })

  it('rejects an unknown kind of place', async () => {
    const fetch = vi.fn()

    const { failures } = await run(fetch, [{ ...paris, kind: 'hotel' }])

    expect(failures).toEqual(['Paris: unknown kind "hotel"'])
    expect(fetch).not.toHaveBeenCalled()
  })

  it('reports what failed and goes on with the next ones', async () => {
    const roma = { ...paris, name: 'Roma' }
    const fetch = api({ 'destination-catalog': [{ id: 'd1', name: 'Paris' }] }, () => json({}, 403))

    await expect(run(fetch, [roma, paris])).resolves.toEqual({
      linked: 0,
      skipped: 0,
      failures: ['Roma: not found in the catalog', 'Paris: update failed with HTTP 403'],
    })
  })
})
