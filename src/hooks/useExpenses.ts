import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth'
import {
  createExpense,
  deleteExpense,
  getExpenseSummary,
  listTripExpenses,
  updateExpense,
  type ExpenseInput,
} from '../services/expenses'
import { budgetSummaryKey } from './budgetKeys'
import { useApiMutation } from './useApiMutation'
import { usePaginatedQuery } from './usePaginatedQuery'

/** Quantas despesas aparecem por página. */
const PAGE_SIZE = 10

const expensesKey = (userId: string | undefined, tripId: string) =>
  ['trip-expenses', userId, tripId] as const
const expenseSummaryKey = (userId: string | undefined, tripId: string) =>
  ['expense-summary', userId, tripId] as const

/** As despesas da viagem, em páginas. */
export function useTripExpenseList(tripId: string) {
  const { user } = useAuth()
  return usePaginatedQuery({
    queryKey: expensesKey(user?.id, tripId),
    queryFn: ({ page, limit }) => listTripExpenses(tripId, { page, limit }),
    initialLimit: PAGE_SIZE,
  })
}

/** Quanto foi gasto, o saldo de cada pessoa e quem deve a quem. */
export function useExpenseSummary(tripId: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: expenseSummaryKey(user?.id, tripId),
    queryFn: () => getExpenseSummary(tripId),
  })
}

/**
 * Registrar, alterar e excluir despesas. Qualquer mudança refaz a lista, o resumo de quem
 * deve a quem e o orçamento, que mostra o gasto.
 */
export function useExpenseMutations(tripId: string) {
  const { user } = useAuth()
  const invalidateKeys = [
    expensesKey(user?.id, tripId),
    expenseSummaryKey(user?.id, tripId),
    budgetSummaryKey(user?.id, tripId),
  ]

  const save = useApiMutation({
    mutationFn: ({ id, input }: { id?: string; input: ExpenseInput }) =>
      id ? updateExpense(id, input) : createExpense(tripId, input),
    invalidateKeys,
  })

  const remove = useApiMutation<void, string>({
    mutationFn: (id) => deleteExpense(id),
    invalidateKeys,
  })

  return { save, remove }
}
