import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPhotoLoader, USER_AGENT } from './download.mjs'
import manifest from '../../demo-photos/manifest.json'

const entry = { url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Paris.JPG' }
const image = (type = 'image/jpeg') =>
  new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': type } })

let cacheDir
beforeEach(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'demo-photos-'))
})
afterEach(() => rm(cacheDir, { recursive: true, force: true }))

const loader = (fetch, options = {}) =>
  createPhotoLoader({ cacheDir, fetch, wait: vi.fn(), log: () => {}, ...options })

describe('createPhotoLoader', () => {
  it('downloads a photo once and reads it from the cache afterwards', async () => {
    const fetch = vi.fn().mockResolvedValue(image())

    const first = await loader(fetch)(entry)
    const second = await loader(fetch)(entry)

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][1].headers['user-agent']).toBe(USER_AGENT)
    expect(first.filename).toMatch(/^[0-9a-f]{24}\.jpg$/)
    expect(second.filename).toBe(first.filename)
    expect([...second.bytes]).toEqual([1, 2, 3])
    expect(await readdir(cacheDir)).toEqual([first.filename])
  })

  it('pauses between downloads and when Wikimedia asks to', async () => {
    const wait = vi.fn()
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'retry-after': '7' } }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(image('image/png'))

    await loader(fetch, { wait, pauseMs: 500 })(entry)

    expect(wait.mock.calls).toEqual([[7000], [30000], [500]])
  })

  it.each([
    [new Response(null, { status: 404 }), 'download failed with HTTP 404'],
    [image('text/html'), 'the photo must be JPEG, PNG or WebP'],
  ])('rejects a bad answer and caches nothing (%#)', async (response, message) => {
    await expect(loader(vi.fn().mockResolvedValue(response))(entry)).rejects.toThrow(message)

    expect(await readdir(cacheDir)).toEqual([])
  })

  it.each(['http://upload.wikimedia.org/a.jpg', 'https://example.com/a.jpg'])(
    'only downloads from Wikimedia (%s)',
    async (url) => {
      const fetch = vi.fn()

      await expect(loader(fetch)({ url })).rejects.toThrow('must come from Wikimedia Commons')
      expect(fetch).not.toHaveBeenCalled()
    },
  )
})

describe('manifest', () => {
  it('credits every photo and lists each place once', () => {
    for (const item of manifest) {
      expect(item).toMatchObject({
        name: expect.any(String),
        author: expect.any(String),
        license: expect.stringMatching(/^(CC0|CC BY|Public domain)/),
        page: expect.stringMatching(/^https:\/\/commons\.wikimedia\.org\//),
        url: expect.stringMatching(/^https:\/\/(upload|thumb)\.wikimedia\.org\//),
      })
      expect(item.kind === 'activity' ? Boolean(item.city) : item.kind === 'destination').toBe(true)
    }
    const places = manifest.map((item) => `${item.kind}:${item.name}:${item.city ?? ''}`)
    expect(new Set(places).size).toBe(places.length)
  })
})
