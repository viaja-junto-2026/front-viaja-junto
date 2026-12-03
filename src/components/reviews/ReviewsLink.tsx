import { Star } from 'lucide-react'
import { Button } from '../ui/Button'
import { REVIEWS_SECTION_ID } from './reviewsSection'

/** Leva às avaliações, que ficam no fim da página de destino ou de atividade. */
export function ReviewsLink() {
  return (
    <Button
      variant="solid"
      leftIcon={<Star aria-hidden="true" size={20} />}
      onClick={() =>
        document.getElementById(REVIEWS_SECTION_ID)?.scrollIntoView?.({ behavior: 'smooth' })
      }
    >
      Ver avaliações
    </Button>
  )
}
