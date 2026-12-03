import { Building2, Earth, Landmark, MessageSquare, Star, Trees, Umbrella } from 'lucide-react'
import { AdminPhotoButton } from '../../components/catalog/AdminPhotoButton'
import { ReviewsLink } from '../../components/reviews/ReviewsLink'
import { DetailHero } from '../../components/ui/DetailHero'
import { DisplayTitle } from '../../components/ui/DisplayTitle'
import { LocationLine } from '../../components/ui/LocationLine'
import { Postcard } from '../../components/ui/Postcard'
import { StatPanel } from '../../components/ui/StatPanel'
import { paths } from '../../routes/paths'
import type { DestinationDetails } from '../../services/destinations'
import { formatRating } from '../../utils/format'
import { destinationCategoryLabels, type DestinationCategory } from '../../utils/labels'

const categoryIcons: Record<DestinationCategory, typeof Building2> = {
  CITY: Building2,
  BEACH: Umbrella,
  NATURE: Trees,
  CULTURAL: Landmark,
}

type DestinationHeaderProps = {
  destination: DestinationDetails
}

/**
 * Cabeçalho da página do destino: nome, país e descrição ao lado do cartão-postal; nota,
 * avaliações, categoria e país na caixa marrom.
 */
export function DestinationHeader({ destination }: DestinationHeaderProps) {
  const { name, country, category, averageRating, reviewCount } = destination
  const CategoryIcon = category ? categoryIcons[category] : Earth

  return (
    <DetailHero
      back={{ to: paths.destinations, label: 'Explorar destinos' }}
      media={
        <Postcard
          src={destination.photoUrl}
          alt={name}
          place={name}
          region={country}
          icon={CategoryIcon}
        />
      }
      facts={
        <StatPanel
          label="Resumo do destino"
          stats={[
            {
              label: 'Nota média',
              value: averageRating === null ? 'Sem nota' : formatRating(averageRating),
              icon: Star,
            },
            { label: 'Avaliações', value: reviewCount, icon: MessageSquare },
            {
              label: 'Categoria',
              value: category ? destinationCategoryLabels[category] : '–',
              icon: CategoryIcon,
            },
            { label: 'País', value: country ?? '–', icon: Earth },
          ]}
        />
      }
    >
      <DisplayTitle size="page">{name}</DisplayTitle>

      {country && <LocationLine>{country}</LocationLine>}

      {destination.description && (
        <p className="text-body-md text-gray-ink">{destination.description}</p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <ReviewsLink />
        <AdminPhotoButton kind="destination" id={destination.id} name={name} />
      </div>
    </DetailHero>
  )
}
