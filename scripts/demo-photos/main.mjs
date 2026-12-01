/**
 * Ponto de entrada do serviço `photos` do docker-compose. Lê `manifest.json` e envia
 * cada foto com o acesso da conta de demonstração, que é administradora.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createPhotoLoader } from './download.mjs'
import { uploadPhotos } from './upload.mjs'

const photosDir = process.env.PHOTOS_DIR ?? '/photos'
const cacheDir = process.env.CACHE_DIR ?? '/cache'
const apiUrl = process.env.API_URL ?? 'http://api:3000/api'
const storageUrl = process.env.STORAGE_URL ?? 'http://ministack:4566'

// A assinatura do acesso é a do próprio back-end (montada só para leitura): nenhuma chave
// é copiada para este repositório.
const { signDemoToken, DEMO_JWT_SECRET } = await import(
  process.env.DEMO_HELPERS ?? '/app/demo-helpers.mjs'
)

/** O endereço público da foto usa `localhost`; daqui, o armazenamento tem outro nome. */
async function isOnline(photoUrl) {
  const { pathname } = new URL(photoUrl)
  try {
    return (await fetch(new URL(pathname, storageUrl), { method: 'HEAD' })).ok
  } catch {
    return false
  }
}

const entries = JSON.parse(await readFile(join(photosDir, 'manifest.json'), 'utf8'))
console.log(`Conferindo ${entries.length} fotos de demonstração...`)
console.log('Na primeira vez elas são baixadas e enviadas aos poucos: leva cerca de 50 minutos.')
console.log('O app já pode ser usado enquanto isso; os destinos vêm primeiro.')

const { uploaded, skipped, failures } = await uploadPhotos({
  apiUrl,
  // A API limita os envios por minuto, então o acesso precisa durar a execução inteira.
  token: signDemoToken(process.env.JWT_SECRET || DEMO_JWT_SECRET, 3),
  entries,
  loadPhoto: createPhotoLoader({ cacheDir }),
  isOnline,
})

console.log(
  `${uploaded} fotos enviadas, ${skipped} já estavam no ar, ${failures.length} com problema.`,
)
if (failures.length > 0) {
  console.log('Rode `docker compose up photos` para tentar de novo as que faltaram.')
  // A falha aparece no `docker compose`, mas não impede o app de subir.
  process.exitCode = 1
}
