import type { ExpenseSummary, TripExpense } from '../services/expenses'
import type { Paginated, PaginationMeta } from '../types/pagination'
import { makePaginationMeta } from './reviews'
import { testUser } from './auth'

/** Quem mais está na viagem dos testes. */
export const BIA = 'bia'
export const CAIO = 'caio'

/** Despesa para os testes: R$ 90,00 pagos pelo usuário logado e divididos com a Bia. */
export function makeExpense(overrides: Partial<TripExpense> = {}): TripExpense {
  return {
    id: 'e1',
    tripId: 't1',
    payerId: testUser.id,
    amount: 9000,
    currency: 'BRL',
    exchangeRate: null,
    description: 'Jantar no Bairro Alto',
    spentOn: '2027-07-03',
    split: { type: 'equal', participants: [testUser.id, BIA] },
    createdBy: testUser.id,
    createdAt: '2027-07-03T21:00:00.000Z',
    ...overrides,
  }
}

/** Resposta paginada de despesas para os testes. */
export function makePaginatedExpenses(
  data: TripExpense[] = [makeExpense()],
  metaOverrides: Partial<PaginationMeta> = {},
): Paginated<TripExpense> {
  return { data, meta: makePaginationMeta({ total: data.length, ...metaOverrides }) }
}

/** Resumo de quem deve a quem: a Bia deve R$ 45,00 ao usuário. */
export function makeExpenseSummary(overrides: Partial<ExpenseSummary> = {}): ExpenseSummary {
  return {
    currency: 'BRL',
    total: 9000,
    balances: [
      { participant: BIA, paid: 0, owed: 4500, settled: 0, net: -4500 },
      { participant: testUser.id, paid: 9000, owed: 4500, settled: 0, net: 4500 },
    ],
    transfers: [{ from: BIA, to: testUser.id, amount: 4500 }],
    ...overrides,
  }
}
