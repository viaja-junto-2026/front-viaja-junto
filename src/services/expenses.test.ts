import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeExpense, makeExpenseSummary, makePaginatedExpenses } from '../test/expenses'
import type { ExpenseInput } from './expenses'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

async function load(fetchMock: ReturnType<typeof vi.fn>) {
  vi.stubEnv('VITE_API_URL', 'http://api.test')
  vi.stubGlobal('fetch', fetchMock)
  return import('./expenses')
}

const request = (fetchMock: ReturnType<typeof vi.fn>, call = 0) =>
  fetchMock.mock.calls[call][0] as Request

const input: ExpenseInput = {
  payerId: 'ana',
  amount: 9050,
  currency: 'BRL',
  exchangeRate: null,
  description: 'Jantar',
  spentOn: '2027-07-03',
  split: { type: 'equal', participants: ['ana', 'bia'] },
}

describe('expense services', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('lists the expenses of a trip, page by page', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(makePaginatedExpenses()))
    const { listTripExpenses } = await load(fetchMock)

    await expect(listTripExpenses('t1', { page: 2, limit: 10 })).resolves.toMatchObject({
      data: [{ id: 'e1' }],
    })
    const { url } = request(fetchMock)
    expect(url).toContain('http://api.test/api/trip-expenses?')
    expect(url).toContain('tripId=t1')
    expect(url).toContain('page=2')
    expect(url).toContain('limit=10')
  })

  it('records an expense with the optional fields only when they are filled', async () => {
    // Uma resposta nova a cada chamada: o corpo de uma resposta só pode ser lido uma vez.
    const fetchMock = vi.fn().mockImplementation(async () => jsonResponse(makeExpense(), 201))
    const { createExpense } = await load(fetchMock)

    await createExpense('t1', input)
    await createExpense('t1', { ...input, description: '', spentOn: null })

    const first = request(fetchMock, 0)
    expect(first.method).toBe('POST')
    expect(first.url).toBe('http://api.test/api/trip-expenses')
    expect(await first.json()).toEqual({
      tripId: 't1',
      payerId: 'ana',
      amount: 9050,
      currency: 'BRL',
      description: 'Jantar',
      spentOn: '2027-07-03',
      split: { type: 'equal', participants: ['ana', 'bia'] },
    })
    const second = await request(fetchMock, 1).json()
    expect(second).not.toHaveProperty('description')
    expect(second).not.toHaveProperty('spentOn')
  })

  it('sends the exchange rate only for another currency', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(makeExpense(), 201))
    const { createExpense } = await load(fetchMock)

    await createExpense('t1', { ...input, currency: 'EUR', exchangeRate: 5.5 })

    expect(await request(fetchMock).json()).toMatchObject({ currency: 'EUR', exchangeRate: 5.5 })
  })

  it('changes an expense', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(makeExpense()))
    const { updateExpense } = await load(fetchMock)

    await updateExpense('e1', input)

    const sent = request(fetchMock)
    expect(sent.method).toBe('PATCH')
    expect(sent.url).toBe('http://api.test/api/trip-expenses/e1')
    expect(await sent.json()).toMatchObject({ payerId: 'ana', amount: 9050 })
  })

  it('deletes an expense', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    const { deleteExpense } = await load(fetchMock)

    await expect(deleteExpense('e1')).resolves.toBeUndefined()
    expect(request(fetchMock).method).toBe('DELETE')
    expect(request(fetchMock).url).toBe('http://api.test/api/trip-expenses/e1')
  })

  it('gets who owes whom', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(makeExpenseSummary()))
    const { getExpenseSummary } = await load(fetchMock)

    await expect(getExpenseSummary('t1')).resolves.toMatchObject({ total: 9000 })
    expect(request(fetchMock).url).toBe('http://api.test/api/trips/t1/expenses/summary')
  })

  it('throws an ApiError when the API refuses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ statusCode: 403, message: 'Forbidden' }, 403))
    const { createExpense } = await load(fetchMock)

    await expect(createExpense('t1', input)).rejects.toMatchObject({ status: 403 })
  })
})
