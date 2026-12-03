import { describe, expect, it } from 'vitest'
import manifest from '../../demo-photos/manifest.json'

describe('manifest', () => {
  it('credits every photo and only points to Wikimedia Commons', () => {
    for (const item of manifest) {
      expect(item).toMatchObject({
        name: expect.any(String),
        author: expect.any(String),
        license: expect.stringMatching(/^(CC0|CC BY|Public domain)/),
        page: expect.stringMatching(/^https:\/\/commons\.wikimedia\.org\//),
        url: expect.stringMatching(/^https:\/\/(upload|thumb)\.wikimedia\.org\//),
      })
      expect(item.url.length).toBeLessThanOrEqual(2048)
      expect(item.kind === 'activity' ? Boolean(item.city) : item.kind === 'destination').toBe(true)
    }
  })

  it('lists each place once', () => {
    const places = manifest.map((item) => `${item.kind}:${item.name}:${item.city ?? ''}`)

    expect(new Set(places).size).toBe(places.length)
  })
})
