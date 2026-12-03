import { describe, expect, it } from 'vitest'
import html from '../../index.html?raw'
import manifestSource from '../../public/manifest.webmanifest?raw'

type Icon = { src: string; sizes: string; purpose: string }

const manifest = JSON.parse(manifestSource)
// Os arquivos da pasta public/ são servidos na raiz do site: `/icons/x.png` é `public/icons/x.png`.
const publicFiles = Object.keys(import.meta.glob('../../public/**/*.png', { query: '?url' })).map(
  (path) => path.replace('../../public', ''),
)

describe('web app manifest', () => {
  it('describes an installable app that opens on the home page', () => {
    expect(manifest).toMatchObject({
      id: '/',
      name: 'ViajaJunto',
      lang: 'pt-BR',
      start_url: '/',
      scope: '/',
      display: 'standalone',
    })
    expect(manifest.short_name.length).toBeLessThanOrEqual(12)
  })

  it('uses the same theme color as the page', () => {
    const color = html.match(/<meta name="theme-color" content="([^"]+)"/)?.[1]

    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/)
    expect(color).toBe(manifest.theme_color)
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('has the 192 and 512 icons and a maskable one, all of them existing files', () => {
    const icons: Icon[] = manifest.icons

    expect(icons.filter((icon) => icon.purpose === 'any').map((icon) => icon.sizes)).toEqual([
      '192x192',
      '512x512',
    ])
    expect(icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
    expect(publicFiles).toEqual(expect.arrayContaining(icons.map((icon) => icon.src)))
  })

  it('is linked from the page, together with the icon for iOS', () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />')
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />')
    expect(publicFiles).toContain('/icons/apple-touch-icon.png')
  })
})
