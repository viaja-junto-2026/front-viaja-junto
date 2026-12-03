import { apiClient } from './apiClient'
import { unwrap } from './apiError'
import type { components } from './generated/schema'

/** Os lugares de um destino: do catálogo e, se faltar, do Google Places. */
export type DiscoveredActivities = components['schemas']['DestinationActivitiesResponseDto']

/** Os tipos de lugar que a API sabe procurar. */
export type DiscoveryType = 'TOUR' | 'FOOD' | 'LODGING'

/** O máximo que a API devolve em uma busca. */
export const DISCOVERY_LIMIT = 20

/**
 * Pede lugares de um tipo em volta do destino. A API responde pelo catálogo e só procura
 * fora quando falta; o que ela achar entra no catálogo. Precisa de login; lança `ApiError`
 * (429 muitas buscas; 502, 503 ou 504 quando o serviço externo falha e não há o que mostrar).
 */
export async function discoverActivities(
  destinationId: string,
  type: DiscoveryType,
): Promise<DiscoveredActivities> {
  return unwrap(
    await apiClient.GET('/api/destination-catalog/{id}/activities', {
      params: { path: { id: destinationId }, query: { type, limit: DISCOVERY_LIMIT } },
    }),
  )
}
