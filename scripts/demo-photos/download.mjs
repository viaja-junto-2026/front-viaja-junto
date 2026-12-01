/**
 * Baixa cada foto do Wikimedia Commons uma única vez e a guarda no computador (cache).
 * Nas próximas execuções, a foto vem do cache e não é preciso internet.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const HOSTS = new Set(['upload.wikimedia.org', 'thumb.wikimedia.org'])
const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }
// A Wikimedia pede que programas se identifiquem. O texto não leva dados pessoais.
export const USER_AGENT = 'DemoPhotoCatalog/1.0 (educational demo project)'

async function readCached(cacheDir, key) {
  for (const extension of Object.values(EXTENSIONS)) {
    try {
      const filename = `${key}${extension}`
      return { filename, bytes: await readFile(join(cacheDir, filename)) }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }
  return undefined
}

/**
 * @returns {(entry: {url: string}) => Promise<{filename: string, bytes: Uint8Array}>}
 */
export function createPhotoLoader({
  cacheDir,
  fetch = globalThis.fetch,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log = console.log,
  /** Intervalo entre downloads, para respeitar o limite do Wikimedia. */
  pauseMs = 1000,
}) {
  async function download(url, attempts = 6) {
    const response = await fetch(url, { headers: { 'user-agent': USER_AGENT } })
    if ((response.status === 429 || response.status === 503) && attempts > 1) {
      const seconds = Number(response.headers.get('retry-after')) || 30
      log(`  o Wikimedia pediu uma pausa de ${seconds} s`)
      await wait(seconds * 1000)
      return download(url, attempts - 1)
    }
    if (!response.ok) throw new Error(`download failed with HTTP ${response.status}`)
    return response
  }

  return async function loadPhoto({ url }) {
    const { protocol, hostname } = new URL(url)
    if (protocol !== 'https:' || !HOSTS.has(hostname)) {
      throw new Error('the photo must come from Wikimedia Commons')
    }

    const key = createHash('sha256').update(url).digest('hex').slice(0, 24)
    const cached = await readCached(cacheDir, key)
    if (cached) return cached

    const response = await download(url)
    const extension = EXTENSIONS[response.headers.get('content-type')?.split(';')[0]]
    if (!extension) throw new Error('the photo must be JPEG, PNG or WebP')
    const bytes = new Uint8Array(await response.arrayBuffer())

    // Grava com outro nome e só então renomeia: um download interrompido não vira cache.
    const filename = `${key}${extension}`
    await mkdir(cacheDir, { recursive: true })
    await writeFile(join(cacheDir, `${filename}.part`), bytes)
    await rename(join(cacheDir, `${filename}.part`), join(cacheDir, filename))
    await wait(pauseMs)
    return { filename, bytes }
  }
}
