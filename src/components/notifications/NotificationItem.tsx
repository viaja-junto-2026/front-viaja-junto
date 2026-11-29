import { Check, Flag, MapPin, Ticket, Users, Wallet, type LucideIcon } from 'lucide-react'
import { paths } from '../../routes/paths'
import type { Notification } from '../../services/notifications'
import { formatDateTime } from '../../utils/format'
import { describeNotification, type NotificationCategory } from '../../utils/notifications'
import { Button } from '../ui/Button'
import { CardCompact } from '../ui/Card'
import { IconTile } from '../ui/IconTile'
import { Tag } from '../ui/Tag'
import { TextLink } from '../ui/TextLink'

const categoryIcons: Record<NotificationCategory, LucideIcon> = {
  members: Users,
  destinations: MapPin,
  activities: Ticket,
  budget: Wallet,
  status: Flag,
}

type NotificationItemProps = {
  notification: Notification
  /** Quem está logado, para dizer "você" quando o aviso é sobre a própria pessoa. */
  userId: string | undefined
  onRead: (id: string) => void
  /** Marcando este aviso como lido. */
  marking?: boolean
  /** A pessoa saiu da viagem depois deste aviso: sem link para ela. */
  lostAccess?: boolean
}

/** Um aviso: o que mudou, em qual viagem e quando. Os não lidos ganham um destaque. */
export function NotificationItem({
  notification,
  userId,
  onRead,
  marking = false,
  lostAccess = false,
}: NotificationItemProps) {
  const { id, tripId, read, createdAt } = notification
  const { message, category, tripName, canOpenTrip } = describeNotification(notification, userId)

  return (
    <CardCompact
      as="li"
      className={`flex gap-3 border-l-4 sm:gap-4 ${read ? 'border-l-beige-sand' : 'border-l-red-ruby'}`}
    >
      <IconTile icon={categoryIcons[category]} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <p
            className={`min-w-0 break-words ${read ? 'text-body-md text-gray-ink' : 'text-label-lg text-brown-espresso'}`}
          >
            {message}
          </p>
          {!read && <Tag>Novo</Tag>}
        </div>
        <p className="text-body-sm break-words text-gray-dim">
          {tripName}
          <span className="block">
            <time dateTime={createdAt}>{formatDateTime(createdAt)}</time>
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
          {canOpenTrip && !lostAccess && (
            // Abrir a viagem já conta como leitura.
            <TextLink to={paths.tripDetails(tripId)} onClick={() => !read && onRead(id)}>
              Ver viagem
            </TextLink>
          )}
          {!read && (
            <Button
              variant="outline"
              loading={marking}
              leftIcon={<Check aria-hidden="true" size={16} />}
              onClick={() => onRead(id)}
            >
              Marcar como lido
            </Button>
          )}
        </div>
      </div>
    </CardCompact>
  )
}
