import { Search } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import { useApiMutation } from '../../hooks/useApiMutation'
import { discoverActivities, type DiscoveryType } from '../../services/discovery'
import { getErrorMessage } from '../../utils/errorMessages'
import { activityTypeLabels } from '../../utils/labels'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { Card, CardTitle } from '../ui/Card'
import { Select } from '../ui/Select'

const typeOptions = (['TOUR', 'FOOD', 'LODGING'] as const).map((value) => ({
  value,
  label: activityTypeLabels[value],
}))

/** O que a busca fez, sem prometer o que a API não fez. */
function describeResult(imported: number, total: number): string {
  const places = total === 1 ? '1 lugar' : `${total} lugares`
  if (imported === 0) return `Nenhum lugar novo desta vez. A busca devolveu ${places} do catálogo.`
  const added = imported === 1 ? '1 lugar novo entrou' : `${imported} lugares novos entraram`
  return `${added} no catálogo. A busca devolveu ${places}.`
}

/** Procura mais lugares em volta do destino. Só para quem entrou, como a API exige. */
export function DiscoverActivities({ destinationId }: { destinationId: string }) {
  const { status } = useAuth()
  const [type, setType] = useState<DiscoveryType>('TOUR')
  // Os lugares novos entram no catálogo: a lista de atividades é buscada de novo.
  const search = useApiMutation({
    mutationFn: (chosen: DiscoveryType) => discoverActivities(destinationId, chosen),
    invalidateKeys: [[]],
  })

  if (status !== 'authenticated') return null

  return (
    <Card as="section" aria-label="Buscar mais lugares" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <CardTitle>Buscar mais lugares</CardTitle>
        <p className="text-body-md text-gray-dim">
          Procura lugares perto deste destino e acrescenta ao catálogo o que ainda não estava lá.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="sm:w-64">
          <Select
            label="Tipo de lugar"
            options={typeOptions}
            value={type}
            onChange={(value) => {
              setType(value as DiscoveryType)
              search.reset()
            }}
          />
        </div>
        <Button
          variant="solid"
          leftIcon={<Search aria-hidden="true" size={20} />}
          loading={search.isPending}
          onClick={() => search.mutate(type)}
        >
          Buscar lugares
        </Button>
      </div>

      {search.isError && <Alert variant="error">{getErrorMessage(search.error)}</Alert>}
      {search.data && (
        <div className="flex flex-col gap-2">
          <Alert variant={search.data.imported > 0 ? 'success' : 'info'}>
            {describeResult(search.data.imported, search.data.data.length)}
          </Alert>
          {search.data.data.length > 0 && (
            <ul aria-label="Lugares encontrados" className="flex flex-col gap-1">
              {search.data.data.map((activity) => (
                <li key={activity.id} className="text-body-sm text-gray-ink">
                  {activity.name}
                </li>
              ))}
            </ul>
          )}
          {/* A fonte dos dados precisa ser citada onde eles aparecem. */}
          <p className="text-body-sm text-gray-dim">{search.data.attribution}</p>
        </div>
      )}
    </Card>
  )
}
