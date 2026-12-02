import { Pencil, Receipt } from 'lucide-react'
import type { TripExpense } from '../../services/expenses'
import { describeSplit, formatExchangeRate, valueInTripCurrency } from '../../utils/expenses'
import { formatCurrencyFromMinor, formatDate } from '../../utils/format'
import { IconButton } from '../ui/IconButton'
import { IconTile } from '../ui/IconTile'

type ExpenseRowProps = {
  expense: TripExpense
  /** Moeda da viagem, para mostrar o valor convertido de uma despesa em outra moeda. */
  tripCurrency: string
  nameOf: (userId: string) => string
  /** Só para quem pode editar as despesas. */
  onEdit?: (expense: TripExpense) => void
}

/** Uma despesa: o que foi, quanto, quem pagou, quando e entre quem foi dividida. */
export function ExpenseRow({ expense, tripCurrency, nameOf, onEdit }: ExpenseRowProps) {
  const { description, amount, currency, payerId, spentOn, split } = expense
  const title = description || 'Despesa sem descrição'
  const converted = valueInTripCurrency(expense, tripCurrency)

  return (
    <li className="flex items-start gap-4 py-4">
      <IconTile icon={Receipt} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-label-lg break-words text-brown-espresso">{title}</p>
          <p className="tabular text-numeric-md text-brown-espresso">
            {formatCurrencyFromMinor(amount, currency)}
          </p>
        </div>
        {converted !== null && (
          <p className="tabular text-body-sm text-gray-dim">
            Cerca de {formatCurrencyFromMinor(converted, tripCurrency)} (1 {currency} ={' '}
            {formatExchangeRate(expense.exchangeRate!)} {tripCurrency})
          </p>
        )}
        <p className="text-body-sm text-gray-dim">
          Pago por {nameOf(payerId)}
          {spentOn && ` em ${formatDate(spentOn)}`}
        </p>
        <p className="text-body-sm text-gray-dim">{describeSplit(split, nameOf)}</p>
      </div>
      {onEdit && (
        <IconButton label={`Editar ${title}`} variant="surface" onClick={() => onEdit(expense)}>
          <Pencil aria-hidden="true" size={20} />
        </IconButton>
      )}
    </li>
  )
}
