import { Pencil, Trash2 } from 'lucide-react'
import type { OwnReview } from '../../services/ownReviews'
import { formatDate } from '../../utils/format'
import { Button } from '../ui/Button'
import { Card, CardTitle } from '../ui/Card'
import { RatingStars } from './RatingStars'

type OwnReviewCardProps = {
  review: OwnReview
  onEdit: () => void
  onDelete: () => void
}

/** A avaliação de quem está logado, com as ações de editar e excluir. */
export function OwnReviewCard({ review, onEdit, onDelete }: OwnReviewCardProps) {
  return (
    <Card as="section" aria-label="Sua avaliação" className="flex flex-col gap-3">
      <CardTitle>Sua avaliação</CardTitle>
      <div className="flex flex-wrap items-center gap-3">
        <RatingStars rating={review.rating} showValue />
        <time dateTime={review.createdAt} className="text-body-sm text-gray-dim">
          {formatDate(review.createdAt)}
        </time>
      </div>
      {review.comment && (
        // Mantém as quebras de linha que a pessoa digitou.
        <p className="text-body-md break-words whitespace-pre-line text-gray-ink">
          {review.comment}
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          variant="outline"
          leftIcon={<Pencil aria-hidden="true" size={16} />}
          onClick={onEdit}
        >
          Editar
        </Button>
        <Button
          variant="danger"
          leftIcon={<Trash2 aria-hidden="true" size={16} />}
          onClick={onDelete}
        >
          Excluir
        </Button>
      </div>
    </Card>
  )
}
