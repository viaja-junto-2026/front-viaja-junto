import type { ExpenseSummary } from '../../services/expenses'
import { formatCurrencyFromMinor } from '../../utils/format'
import { Avatar } from '../ui/Avatar'
import { Card, CardTitle } from '../ui/Card'

type ExpenseSummaryCardProps = {
  summary: ExpenseSummary
  /** Como a pessoa aparece nas frases, por exemplo "Ana (você)". */
  nameOf: (userId: string) => string
  /** O nome sem acréscimos, para as iniciais do avatar. Sem ele, usa `nameOf`. */
  plainNameOf?: (userId: string) => string
}

/** O que cada pessoa tem a receber ou a pagar, em palavras: a cor nunca é o único sinal. */
function describeBalance(net: number, money: (value: number) => string): string {
  if (net > 0) return `Tem ${money(net)} a receber`
  if (net < 0) return `Deve ${money(Math.abs(net))}`
  return 'Está quite'
}

/** Total gasto, quem paga quem para acertar as contas e o saldo de cada pessoa. */
export function ExpenseSummaryCard({
  summary,
  nameOf,
  plainNameOf = nameOf,
}: ExpenseSummaryCardProps) {
  const { currency, total, balances, transfers } = summary
  const money = (value: number) => formatCurrencyFromMinor(value, currency)

  return (
    <Card as="section" aria-label="Resumo das despesas" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <CardTitle>Resumo das despesas</CardTitle>
        <p className="text-label-md text-gray-dim">Total gasto</p>
        <p className="tabular text-numeric-lg text-brown-espresso">{money(total)}</p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-heading text-title-md text-brown-espresso">Quem paga quem</h3>
        {transfers.length === 0 ? (
          <p className="text-body-md text-gray-dim">Todo mundo está quite. Nada a acertar.</p>
        ) : (
          <ul aria-label="Pagamentos para acertar as contas" className="flex flex-col gap-2">
            {transfers.map(({ from, to, amount }) => (
              <li key={`${from}-${to}`} className="text-body-md text-gray-ink">
                <span className="text-label-lg">{nameOf(from)}</span> paga{' '}
                <span className="tabular text-label-lg">{money(amount)}</span> para{' '}
                <span className="text-label-lg">{nameOf(to)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {balances.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-heading text-title-md text-brown-espresso">Saldo de cada pessoa</h3>
          <ul
            aria-label="Saldo de cada pessoa"
            className="flex flex-col divide-y divide-beige-sand"
          >
            {balances.map(({ participant, paid, net }) => (
              <li key={participant} className="flex items-center gap-3 py-3">
                <Avatar name={plainNameOf(participant)} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-label-md break-words text-brown-espresso">
                    {nameOf(participant)}
                  </p>
                  <p className="tabular text-body-sm text-gray-dim">Pagou {money(paid)} no total</p>
                </div>
                <p className="tabular text-right text-label-md text-brown-espresso">
                  {describeBalance(net, money)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
