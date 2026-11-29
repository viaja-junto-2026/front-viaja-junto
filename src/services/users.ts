import { apiClient } from './apiClient'
import { unwrap } from './apiError'
import type { User } from './auth'
import type { components } from './generated/schema'

/** Um país das viagens concluídas da pessoa. */
export type VisitedCountry = components['schemas']['VisitedCountryResponseDto']

/**
 * Só o nome de uma pessoa. A API também devolve e-mail e outros dados da conta: eles são
 * descartados aqui, para não irem ao cache nem à tela.
 */
export async function getUserName(id: string): Promise<string> {
  const { name } = unwrap(await apiClient.GET('/api/users/{id}', { params: { path: { id } } }))
  return name
}

/** Muda o nome de quem está logado. Lança `ApiError` (403 para outra conta, 422). */
export async function updateUserName(id: string, name: string): Promise<User> {
  return unwrap(
    await apiClient.PATCH('/api/users/{id}', { params: { path: { id } }, body: { name } }),
  )
}

/** Os países das viagens concluídas, em ordem de nome. */
export async function getVisitedCountries(): Promise<VisitedCountry[]> {
  return unwrap(await apiClient.GET('/api/users/me/visited-countries'))
}
