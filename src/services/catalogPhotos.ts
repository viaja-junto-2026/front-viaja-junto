import { apiClient } from './apiClient'
import { unwrap } from './apiError'

/** De que catálogo é o item que recebe a foto. */
export type CatalogKind = 'destination' | 'activity'

/** O `multipart/form-data` que a API espera: um campo `file` com a imagem. */
function toFormData(file: File) {
  const form = new FormData()
  form.append('file', file)
  return form
}

/**
 * Envia a foto de um destino ou de uma atividade; ela substitui a anterior. Só administradores:
 * lança `ApiError` (403 para os demais, 422 para um arquivo que a API não aceita).
 */
export async function uploadCatalogPhoto(kind: CatalogKind, id: string, file: File): Promise<void> {
  const options = {
    params: { path: { id } },
    // O tipo do contrato descreve o campo como texto; o conteúdo vai pelo `bodySerializer`.
    body: { file: '' },
    bodySerializer: () => toFormData(file),
  }
  if (kind === 'destination') {
    unwrap(await apiClient.PUT('/api/destination-catalog/{id}/photo', options))
  } else {
    unwrap(await apiClient.PUT('/api/activity-catalog/{id}/photo', options))
  }
}
