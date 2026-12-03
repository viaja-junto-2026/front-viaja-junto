import { Plus, Receipt } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import { ExpenseDialog, type ExpensePerson } from '../../components/expenses/ExpenseDialog'
import { ExpenseRow } from '../../components/expenses/ExpenseRow'
import { ExpenseSummaryCard } from '../../components/expenses/ExpenseSummaryCard'
import { EmptyState } from '../../components/feedback/EmptyState'
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton'
import { QueryState } from '../../components/feedback/QueryState'
import { Button } from '../../components/ui/Button'
import { Card, CardTitle } from '../../components/ui/Card'
import { Pagination } from '../../components/ui/Pagination'
import { useExpenseSummary, useTripExpenseList } from '../../hooks/useExpenses'
import { useTripMembers } from '../../hooks/useTripMembers'
import type { TripExpense } from '../../services/expenses'
import type { Trip } from '../../services/trips'
import { toDay } from '../../components/trips/stopFormValues'
import { splitParticipants } from '../../utils/expenses'

/** Mostrado no lugar de quem já saiu da viagem mas ainda aparece em uma despesa. */
const FORMER_MEMBER = 'Ex-participante'

/** `null` fecha a janela; sem `expense`, ela registra uma despesa nova. */
type DialogState = { expense?: TripExpense } | null

/**
 * Aba Despesas: o que cada pessoa pagou, quem deve a quem e a lista das despesas. Criador e
 * editor registram, alteram e excluem; quem só visualiza vê a mesma tela sem botões.
 */
export function ExpensesTab({ trip }: { trip: Trip }) {
  const { user } = useAuth()
  const [dialog, setDialog] = useState<DialogState>(null)
  const members = useTripMembers(trip)
  const summary = useExpenseSummary(trip.id)
  const list = useTripExpenseList(trip.id)
  const canEdit = trip.role !== 'VIEWER'

  const names = new Map(members.people.map((person) => [person.userId, person.name]))
  const plainNameOf = (userId: string) => names.get(userId) ?? FORMER_MEMBER
  const nameOf = (userId: string) =>
    userId === user?.id ? `${plainNameOf(userId)} (você)` : plainNameOf(userId)

  /** As pessoas do formulário, mais quem já saiu mas ainda está na despesa que se edita. */
  function peopleFor(expense?: TripExpense): ExpensePerson[] {
    const current = members.people.map(({ userId }) => ({ userId, name: nameOf(userId) }))
    if (!expense) return current
    const known = new Set(current.map((person) => person.userId))
    const former = [expense.payerId, ...splitParticipants(expense.split)]
      .filter((id, index, all) => !known.has(id) && all.indexOf(id) === index)
      .map((userId) => ({ userId, name: FORMER_MEMBER }))
    return [...current, ...former]
  }

  const hasExpenses = !list.isEmpty
  // Sem as pessoas da viagem não há quem escolher, então o botão espera por elas.
  const canRegister = canEdit && members.people.length > 0

  return (
    <>
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        {hasExpenses && (
          <QueryState
            isLoading={summary.isLoading}
            isError={summary.isError}
            error={summary.error}
            onRetry={() => void summary.refetch()}
            loading={<LoadingSkeleton variant="card" label="Carregando o resumo das despesas" />}
          >
            {summary.data && (
              <ExpenseSummaryCard
                summary={summary.data}
                nameOf={nameOf}
                plainNameOf={plainNameOf}
              />
            )}
          </QueryState>
        )}

        <QueryState
          isLoading={list.isLoading}
          isError={list.isError}
          error={list.error}
          onRetry={() => void list.refetch()}
          loading={<LoadingSkeleton variant="card" count={2} label="Carregando despesas" />}
          isEmpty={list.isEmpty}
          empty={
            <Card as="section" aria-label="Despesas">
              <EmptyState
                icon={Receipt}
                plainIcon
                title={
                  canEdit ? 'Nenhuma despesa registrada' : 'Esta viagem ainda não tem despesas'
                }
                description={
                  canEdit
                    ? 'Registre o que cada pessoa pagou: o app divide e mostra quem deve a quem.'
                    : 'Quando alguém registrar uma despesa, ela aparece aqui.'
                }
                action={
                  canRegister ? (
                    <Button
                      variant="solid"
                      leftIcon={<Plus aria-hidden="true" size={20} />}
                      onClick={() => setDialog({})}
                    >
                      Registrar despesa
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          }
        >
          <Card as="section" aria-label="Despesas" className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Despesas</CardTitle>
              {canRegister && (
                <Button
                  variant="solid"
                  leftIcon={<Plus aria-hidden="true" size={20} />}
                  onClick={() => setDialog({})}
                >
                  Nova despesa
                </Button>
              )}
            </div>
            <ul aria-label="Lista de despesas" className="flex flex-col divide-y divide-beige-sand">
              {list.items.map((expense) => (
                <ExpenseRow
                  key={expense.id}
                  expense={expense}
                  tripCurrency={trip.currency}
                  nameOf={nameOf}
                  onEdit={canEdit ? (item) => setDialog({ expense: item }) : undefined}
                />
              ))}
            </ul>
            <Pagination
              label="Paginação das despesas"
              page={list.page}
              totalPages={list.meta?.totalPages}
              hasPrevious={list.hasPrevious}
              hasNext={list.hasNext}
              busy={list.isFetching}
              onPageChange={list.setPage}
            />
          </Card>
        </QueryState>
      </div>

      {/* Fica fora dos estados: a janela continua aberta enquanto a lista é atualizada. */}
      {dialog && canEdit && (
        <ExpenseDialog
          tripId={trip.id}
          tripCurrency={trip.currency}
          // A API manda as datas da viagem com hora (`2027-01-15T00:00:00.000Z`); o calendário usa só o dia.
          tripDates={{
            startDate: toDay(trip.startDate) ?? null,
            endDate: toDay(trip.endDate) ?? null,
          }}
          people={peopleFor(dialog.expense)}
          selfId={user?.id}
          expense={dialog.expense}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}
