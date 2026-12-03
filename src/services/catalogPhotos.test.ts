import { afterEach, describe, expect, it, vi } from 'vitest'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

function stub(fetchMock: ReturnType<typeof vi.fn>) {
  vi.stubEnv('VITE_API_URL', 'http://api.test')
  vi.stubGlobal('fetch', fetchMock)
}

const request = (fetchMock: ReturnType<typeof vi.fn>) => fetchMock.mock.calls[0][0] as Request

describe('catalog photo and discovery services', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it.each([
    ['destination', 'destination-catalog'],
    ['activity', 'activity-catalog'],
  ] as const)('uploads the photo of a %s as multipart', async (kind, resource) => {
    const fetchMock = vi.fn().mockResolvedValue(json({ id: 'x' }))
    stub(fetchMock)
    const { uploadCatalogPhoto } = await import('./catalogPhotos')

    await uploadCatalogPhoto(kind, 'x', new File(['abc'], 'a.jpg', { type: 'image/jpeg' }))

    const sent = request(fetchMock)
    expect(sent.method).toBe('PUT')
    expect(sent.url).toBe(`http://api.test/api/${resource}/x/photo`)
    expect(sent.headers.get('content-type')).toContain('multipart/form-data')
  })

  it('throws when the upload is refused', async () => {
    stub(vi.fn().mockResolvedValue(json({ message: 'Forbidden' }, 403)))
    const { uploadCatalogPhoto } = await import('./catalogPhotos')

    await expect(
      uploadCatalogPhoto('destination', 'x', new File([], 'a.jpg')),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('asks for places of a type around a destination', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ data: [], imported: 0, attribution: 'x' }))
    stub(fetchMock)
    const { discoverActivities } = await import('./discovery')

    await expect(discoverActivities('d1', 'FOOD')).resolves.toMatchObject({ imported: 0 })

    expect(request(fetchMock).url).toBe(
      'http://api.test/api/destination-catalog/d1/activities?type=FOOD&limit=20',
    )
  })
})
