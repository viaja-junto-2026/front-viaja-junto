/**
 * Grava nos catálogos o endereço de cada foto de demonstração, pelas rotas oficiais da API
 * (só administradores). Nenhuma imagem é baixada nem enviada: o navegador a carrega direto
 * do Wikimedia Commons. Quem já está com o endereço certo é pulado, e quem tem outra foto que
 * ainda abre (uma enviada pelo app) também: ela não é sobrescrita.
 */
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
 * @param {(photoUrl: string) => Promise<boolean>} [options.isOnline] A outra foto ainda abre?
 * @returns {Promise<{linked: number, skipped: number, failures: string[]}>}
 */
export async function linkPhotos({
  apiUrl,
  token,
  entries,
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

  /** O catálogo inteiro, lido uma vez só: poupa o limite de chamadas da API. */
  async function readCatalog(resource) {
    const items = []
    for (let page = 1, hasNext = true; hasNext; page += 1) {
      const response = await call(`${apiUrl}/${resource}?page=${page}&limit=100`)
      if (!response.ok) throw new Error(`catalog failed with HTTP ${response.status}`)
      const body = await response.json()
      items.push(...body.data)
      hasNext = Boolean(body.meta?.hasNext)
    }
    return items
  }

  const result = { linked: 0, skipped: 0, failures: [] }
  let done = 0

  function fail(entry, message) {
    result.failures.push(`${entry.name}: ${message}`)
    log(`  ✗ ${entry.name}: ${message}`)
  }

  /** As fotos de um tipo, uma de cada vez. */
  async function linkKind(kind, list) {
    const resource = resources[kind]
    let items
    try {
      if (!resource) throw new Error(`unknown kind "${kind}"`)
      items = await readCatalog(resource)
    } catch (error) {
      list.forEach((entry) => fail(entry, error.message))
      return
    }

    for (const entry of list) {
      try {
        const target = findTarget(entry, items)
        if (!target) throw new Error('not found in the catalog')
        if (
          target.photoUrl === entry.url ||
          (target.photoUrl && (await isOnline(target.photoUrl)))
        ) {
          result.skipped += 1
          continue
        }
        const response = await call(`${apiUrl}/${resource}/${target.id}`, {
          method: 'PATCH',
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          body: JSON.stringify({ photoUrl: entry.url }),
        })
        if (!response.ok) throw new Error(`update failed with HTTP ${response.status}`)
        result.linked += 1
        done += 1
        log(`  ✓ ${done} ${entry.name}`)
      } catch (error) {
        fail(entry, error.message)
      }
    }
  }

  // Destinos e atividades ao mesmo tempo: a API conta o limite de cada rota à parte.
  const kinds = [...new Set(entries.map((entry) => entry.kind))]
  await Promise.all(
    kinds.map((kind) =>
      linkKind(
        kind,
        entries.filter((entry) => entry.kind === kind),
      ),
    ),
  )

  return result
}
