/**
 * Envia as fotos de demonstração pelas rotas oficiais da API (só administradores).
 * Lugares que já têm uma foto no ar são pulados, então rodar de novo é rápido.
 */
import { extname } from 'node:path'

const CONTENT_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
}
/** O limite da API para cada foto. */
export const MAX_BYTES = 5 * 1024 * 1024

const resources = { destination: 'destination-catalog', activity: 'activity-catalog' }
const same = (a, b) => a?.trim().toLocaleLowerCase('pt-BR') === b?.trim().toLocaleLowerCase('pt-BR')

/** O item do catálogo com o mesmo nome (e a mesma cidade, nas atividades). */
export function findTarget(entry, items) {
  return items.find(
    (item) => same(item.name, entry.name) && (!entry.city || same(item.city, entry.city)),
  )
}

/**
 * @param {object} options
 * @param {string} options.apiUrl Endereço da API, terminado em `/api`.
 * @param {string} options.token Acesso de um administrador.
 * @param {Array<{kind: string, name: string, city?: string, url: string}>} options.entries
 * @param {(entry: object) => Promise<{filename: string, bytes: Uint8Array}>} options.loadPhoto
 * @param {(photoUrl: string) => Promise<boolean>} [options.isOnline] A foto atual ainda abre?
 * @returns {Promise<{uploaded: number, skipped: number, failures: string[]}>}
 */
export async function uploadPhotos({
  apiUrl,
  token,
  entries,
  loadPhoto,
  isOnline = async () => false,
  fetch = globalThis.fetch,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log = console.log,
}) {
  /** Repete quando a API pede para ir mais devagar (429). */
  async function call(url, init, attempts = 5) {
    const response = await fetch(url, init)
    if (response.status !== 429 || attempts <= 1) return response
    const seconds = Number(response.headers.get('retry-after')) || 15
    log(`  a API pediu uma pausa de ${seconds} s`)
    await wait(seconds * 1000)
    return call(url, init, attempts - 1)
  }

  const catalogs = new Map()
  /** O catálogo inteiro, lido uma vez só: poupa o limite de chamadas da API. */
  async function readCatalog(resource) {
    if (catalogs.has(resource)) return catalogs.get(resource)
    const items = []
    for (let page = 1, hasNext = true; hasNext; page += 1) {
      const response = await call(`${apiUrl}/${resource}?page=${page}&limit=100`)
      if (!response.ok) throw new Error(`catalog failed with HTTP ${response.status}`)
      const body = await response.json()
      items.push(...body.data)
      hasNext = Boolean(body.meta?.hasNext)
    }
    catalogs.set(resource, items)
    return items
  }

  /** Devolve `false` quando não foi preciso enviar. */
  async function send(entry) {
    const resource = resources[entry.kind]
    if (!resource) throw new Error(`unknown kind "${entry.kind}"`)

    const target = findTarget(entry, await readCatalog(resource))
    if (!target) throw new Error('not found in the catalog')
    if (target.photoUrl && (await isOnline(target.photoUrl))) return false

    const { filename, bytes } = await loadPhoto(entry)
    const type = CONTENT_TYPES[extname(filename).toLowerCase()]
    if (!type) throw new Error('the photo must be JPEG, PNG or WebP')
    if (bytes.byteLength > MAX_BYTES) throw new Error('the photo is larger than 5 MB')

    const body = new FormData()
    body.append('file', new Blob([bytes], { type }), filename)
    const upload = await call(`${apiUrl}/${resource}/${target.id}/photo`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}` },
      body,
    })
    if (!upload.ok) throw new Error(`upload failed with HTTP ${upload.status}`)
    return true
  }

  let uploaded = 0
  let skipped = 0
  const failures = []
  // Um de cada vez, para não esbarrar no limite de chamadas da API.
  for (const [index, entry] of entries.entries()) {
    const position = `${index + 1}/${entries.length}`
    try {
      if (await send(entry)) {
        uploaded += 1
        log(`  ✓ ${position} ${entry.name}`)
      } else {
        skipped += 1
      }
    } catch (error) {
      failures.push(`${entry.name}: ${error.message}`)
      log(`  ✗ ${position} ${entry.name}: ${error.message}`)
    }
  }

  return { uploaded, skipped, failures }
}
