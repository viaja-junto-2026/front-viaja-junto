import { describe, expect, it, vi } from 'vitest'
import { findTarget, MAX_BYTES, uploadPhotos } from './upload.mjs'

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers })
const catalog = (data, hasNext = false) => json({ data, meta: { hasNext } })

const paris = { kind: 'destination', name: 'Paris', url: 'https://example/paris.jpg' }
const louvre = { kind: 'activity', name: 'Museu do Louvre', city: 'Paris', url: 'x' }
const photo = (filename = 'abc.webp', size = 3) => ({ filename, bytes: new Uint8Array(size) })

function run(fetch, entries = [paris], options = {}) {
  return uploadPhotos({
    apiUrl: 'http://api/api',
    token: 'admin',
    entries,
    loadPhoto: async () => photo(),
    fetch,
    wait: vi.fn(),
    log: () => {},
    ...options,
  })
}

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

describe('uploadPhotos', () => {
  it('uploads each photo as the admin', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(catalog([{ id: 'd1', name: 'Paris' }]))
      .mockResolvedValueOnce(json({}))
      .mockResolvedValueOnce(catalog([{ id: 'a1', name: 'Museu do Louvre', city: 'Paris' }]))
      .mockResolvedValueOnce(json({}))

    await expect(run(fetch, [paris, louvre])).resolves.toEqual({
      uploaded: 2,
      skipped: 0,
      failures: [],
    })

    const [url, init] = fetch.mock.calls[3]
    expect(url).toBe('http://api/api/activity-catalog/a1/photo')
    expect(init.method).toBe('PUT')
    expect(init.headers.authorization).toBe('Bearer admin')
    expect(init.body.get('file').type).toBe('image/webp')
    expect(init.body.get('file').name).toBe('abc.webp')
  })

  it('reads every page of a catalog only once', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(catalog([{ id: 'd1', name: 'Paris' }], true))
      .mockResolvedValueOnce(catalog([{ id: 'd2', name: 'Roma' }]))
      .mockImplementation(async () => json({}))

    await expect(run(fetch, [paris, { ...paris, name: 'Roma' }])).resolves.toMatchObject({
      uploaded: 2,
    })

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      'http://api/api/destination-catalog?page=1&limit=100',
      'http://api/api/destination-catalog?page=2&limit=100',
      'http://api/api/destination-catalog/d1/photo',
      'http://api/api/destination-catalog/d2/photo',
    ])
  })

  it('skips a place whose photo is still online, without downloading it', async () => {
    const fetch = vi.fn().mockResolvedValue(catalog([{ id: 'd1', name: 'Paris', photoUrl: 'u' }]))
    const loadPhoto = vi.fn()
    const isOnline = vi.fn().mockResolvedValue(true)

    await expect(run(fetch, [paris], { loadPhoto, isOnline })).resolves.toMatchObject({
      uploaded: 0,
      skipped: 1,
    })

    expect(isOnline).toHaveBeenCalledWith('u')
    expect(loadPhoto).not.toHaveBeenCalled()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('uploads again when the current photo is gone', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(catalog([{ id: 'd1', name: 'Paris', photoUrl: 'u' }]))
      .mockResolvedValueOnce(json({}))

    await expect(run(fetch)).resolves.toMatchObject({ uploaded: 1, skipped: 0 })
  })

  it('waits and tries again when the API asks to slow down', async () => {
    const wait = vi.fn()
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json({}, 429, { 'retry-after': '2' }))
      .mockResolvedValueOnce(catalog([{ id: 'd1', name: 'Paris' }]))
      .mockResolvedValueOnce(json({}, 429))
      .mockResolvedValueOnce(json({}))

    await expect(run(fetch, [paris], { wait })).resolves.toMatchObject({ uploaded: 1 })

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

  it.each([
    [photo('abc.gif'), 'the photo must be JPEG, PNG or WebP'],
    [photo('abc.jpg', MAX_BYTES + 1), 'the photo is larger than 5 MB'],
  ])('rejects a photo the API does not accept (%#)', async (file, message) => {
    const fetch = vi.fn().mockResolvedValue(catalog([{ id: 'd1', name: 'Paris' }]))

    const { failures } = await run(fetch, [paris], { loadPhoto: async () => file })

    expect(failures).toEqual([`Paris: ${message}`])
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('reports what failed and goes on with the next ones', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(catalog([]))
      .mockResolvedValueOnce(catalog([{ id: 'a1', name: 'Museu do Louvre', city: 'Paris' }]))
      .mockResolvedValueOnce(json({}, 403))

    await expect(run(fetch, [paris, louvre])).resolves.toEqual({
      uploaded: 0,
      skipped: 0,
      failures: ['Paris: not found in the catalog', 'Museu do Louvre: upload failed with HTTP 403'],
    })
  })
})
