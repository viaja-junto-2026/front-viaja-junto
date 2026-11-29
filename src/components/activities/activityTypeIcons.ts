import { BedDouble, Bus, Compass, MapPin, Utensils, type LucideIcon } from 'lucide-react'
import type { ActivityType } from '../../utils/labels'

/** O ícone de cada tipo de atividade, o mesmo na home e na página do lugar. */
export const activityTypeIcons: Record<ActivityType, LucideIcon> = {
  TOUR: Compass,
  FOOD: Utensils,
  LODGING: BedDouble,
  TRANSPORT: Bus,
  OTHER: MapPin,
}
