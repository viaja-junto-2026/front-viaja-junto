import type { Paginated } from '../types/pagination'
import { apiClient } from './apiClient'
import { unwrap } from './apiError'
import type { components } from './generated/schema'

/** Uma despesa da viagem. Os valores vêm na menor unidade da moeda (centavos). */
export type TripExpense = components['schemas']['TripExpenseResponseDto']

/** Como a despesa é dividida: partes iguais, valores combinados ou pesos. */
export type ExpenseSplit = components['schemas']['ExpenseSplitDto']

/** Saldo de cada pessoa e os pagamentos que acertam as contas. */
export type ExpenseSummary = components['schemas']['ExpenseSummaryResponseDto']

export type ExpenseBalance = ExpenseSummary['balances'][number]
export type ExpenseTransfer = ExpenseSummary['transfers'][number]

type CreateBody = components['schemas']['CreateTripExpenseDto']
type UpdateBody = components['schemas']['UpdateTripExpenseDto']

/** Dados de uma despesa como o formulário os entrega. */
export type ExpenseInput = {
  payerId: string
  /** Na menor unidade de `currency`: R$ 90,00 é `9000`. */
  amount: number
  currency: string
  /** Só para uma moeda diferente da viagem: quanto vale 1 unidade dela na moeda da viagem. */
  exchangeRate: number | null
  description: string
  /** Dia em que foi pago (`AAAA-MM-DD`). */
  spentOn: string | null
  split: ExpenseSplit
}

export type ListExpensesParams = {
  page?: number
  limit?: number
}

/** Despesas de uma viagem, em páginas. Lança `ApiError`. */
export async function listTripExpenses(
  tripId: string,
  { page, limit }: ListExpensesParams = {},
): Promise<Paginated<TripExpense>> {
  return unwrap(
    await apiClient.GET('/api/trip-expenses', { params: { query: { tripId, page, limit } } }),
  )
}

/** Campos opcionais só entram quando preenchidos, como a API espera. */
function optionalFields({ exchangeRate, description, spentOn }: ExpenseInput) {
  return {
    ...(exchangeRate !== null && { exchangeRate }),
    ...(description && { description }),
    ...(spentOn && { spentOn }),
  }
}

/** Registra uma despesa. Lança `ApiError` (403 sem permissão de edição, 422 por campo). */
export async function createExpense(tripId: string, input: ExpenseInput): Promise<TripExpense> {
  const { payerId, amount, currency, split } = input
  const body: CreateBody = { tripId, payerId, amount, currency, split, ...optionalFields(input) }
  return unwrap(await apiClient.POST('/api/trip-expenses', { body }))
}

/** Altera uma despesa; a API confere tudo de novo. Lança `ApiError`. */
export async function updateExpense(id: string, input: ExpenseInput): Promise<TripExpense> {
  const { payerId, amount, currency, split } = input
  const body: UpdateBody = { payerId, amount, currency, split, ...optionalFields(input) }
  return unwrap(
    await apiClient.PATCH('/api/trip-expenses/{id}', { params: { path: { id } }, body }),
  )
}

/** Exclui uma despesa. Lança `ApiError`. */
export async function deleteExpense(id: string): Promise<void> {
  unwrap(await apiClient.DELETE('/api/trip-expenses/{id}', { params: { path: { id } } }))
}

/** Quem deve a quem, na moeda da viagem. Lança `ApiError`. */
export async function getExpenseSummary(tripId: string): Promise<ExpenseSummary> {
  return unwrap(
    await apiClient.GET('/api/trips/{id}/expenses/summary', { params: { path: { id: tripId } } }),
  )
}
