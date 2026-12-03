/**
 * Ponto de entrada do serviço `photos` do docker-compose. Lê `manifest.json` e grava o
 * endereço de cada foto com o acesso da conta de demonstração, que é administradora.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { linkPhotos } from './link.mjs'

const photosDir = process.env.PHOTOS_DIR ?? '/photos'
const apiUrl = process.env.API_URL ?? 'http://api:3000/api'
const storageUrl = process.env.STORAGE_URL ?? 'http://ministack:4566'

// A assinatura do acesso é a do próprio back-end (montada só para leitura): nenhuma chave
// é copiada para este repositório.
const { signDemoToken, DEMO_JWT_SECRET } = await import(
  process.env.DEMO_HELPERS ?? '/app/demo-helpers.mjs'
)

/**
 * Só as fotos enviadas ao armazenamento local são conferidas: o endereço público delas usa
 * `localhost`, e daqui o armazenamento tem outro nome.
 */
async function isOnline(photoUrl) {
  const { hostname, pathname } = new URL(photoUrl)
  if (hostname !== 'localhost') return false
  try {
    return (await fetch(new URL(pathname, storageUrl), { method: 'HEAD' })).ok
  } catch {
    return false
  }
}

const entries = JSON.parse(await readFile(join(photosDir, 'manifest.json'), 'utf8'))
console.log(`Apontando ${entries.length} fotos de demonstração para o Wikimedia Commons...`)
console.log('Na primeira vez leva alguns minutos, pelo limite de chamadas da API.')

const { linked, skipped, failures } = await linkPhotos({
  apiUrl,
  token: signDemoToken(process.env.JWT_SECRET || DEMO_JWT_SECRET, 1),
  entries,
  isOnline,
})

console.log(
  `${linked} fotos apontadas, ${skipped} já estavam certas, ${failures.length} com problema.`,
)
if (failures.length > 0) {
  console.log('Rode `docker compose up photos` para tentar de novo as que faltaram.')
  // A falha aparece no `docker compose`, mas não impede o app de subir.
  process.exitCode = 1
}
