import { MapPin, MessageSquare, Star } from 'lucide-react'
import { activityTypeIcons } from '../../components/activities/activityTypeIcons'
import { AdminPhotoButton } from '../../components/catalog/AdminPhotoButton'
import { ReviewsLink } from '../../components/reviews/ReviewsLink'
import { DetailHero } from '../../components/ui/DetailHero'
import { DisplayTitle } from '../../components/ui/DisplayTitle'
import { ExternalTextLink } from '../../components/ui/ExternalTextLink'
import { LocationLine } from '../../components/ui/LocationLine'
import { Postcard } from '../../components/ui/Postcard'
import { StatPanel } from '../../components/ui/StatPanel'
import { TextLink } from '../../components/ui/TextLink'
import { paths } from '../../routes/paths'
import type { ActivityDetails } from '../../services/activities'
import { formatRating } from '../../utils/format'
import { activityTypeLabels } from '../../utils/labels'
import { formatPlaceLocation } from '../../utils/location'

type ActivityHeaderProps = {
  activity: ActivityDetails
}

/**
 * Cabeçalho da página da atividade: nome, localização, descrição e ações ao lado do
 * cartão-postal; nota, avaliações, tipo e cidade na caixa marrom.
 */
export function ActivityHeader({ activity }: ActivityHeaderProps) {
  const { name, type, city, country, averageRating, reviewCount } = activity
  const locationText = formatPlaceLocation(name, [activity.location, city, country])
  const TypeIcon = activityTypeIcons[type]

  return (
    <DetailHero
      back={{ to: paths.destinations, label: 'Explorar destinos' }}
      media={
        <Postcard
          src={activity.photoUrl}
          alt={name}
          place={city ?? name}
          region={country}
          icon={TypeIcon}
        />
      }
      facts={
        <StatPanel
          label="Resumo da atividade"
          stats={[
            {
              label: 'Nota média',
              value: averageRating === null ? 'Sem nota' : formatRating(averageRating),
              icon: Star,
            },
            { label: 'Avaliações', value: reviewCount, icon: MessageSquare },
            { label: 'Tipo', value: activityTypeLabels[type], icon: TypeIcon },
            { label: 'Cidade', value: city ?? '–', icon: MapPin },
          ]}
        />
      }
    >
      <DisplayTitle size="page">{name}</DisplayTitle>

      {locationText && <LocationLine>{locationText}</LocationLine>}

      {activity.description && <p className="text-body-md text-gray-ink">{activity.description}</p>}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
        <ReviewsLink />
        <AdminPhotoButton kind="activity" id={activity.id} name={name} />
        {activity.destinationId && (
          <TextLink to={paths.destinationDetails(activity.destinationId)}>Ver destino</TextLink>
        )}
        {activity.mapsUrl && (
          <ExternalTextLink href={activity.mapsUrl}>Ver no mapa</ExternalTextLink>
        )}
      </div>
    </DetailHero>
  )
}
