import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/authContext'
import { ApiError } from '../services/apiError'
import {
  createExpense,
  deleteExpense,
  getExpenseSummary,
  listTripExpenses,
  updateExpense,
} from '../services/expenses'
import { listTripMembers } from '../services/members'
import { getUserName } from '../services/users'
import { makeAuthValue, testUser } from '../test/auth'
import { BIA, makeExpense, makeExpenseSummary, makePaginatedExpenses } from '../test/expenses'
import { makeMember } from '../test/members'
import { createTestQueryClient } from '../test/query'
import { makeTrip } from '../test/trips'
import type { Trip } from '../services/trips'
import type { MemberRole } from '../utils/labels'
import { ExpensesTab } from './trip/ExpensesTab'

vi.mock('../services/expenses', () => ({
  listTripExpenses: vi.fn(),
  getExpenseSummary: vi.fn(),
  createExpense: vi.fn(),
  updateExpense: vi.fn(),
  deleteExpense: vi.fn(),
}))
vi.mock('../services/members', () => ({
  listTripMembers: vi.fn(),
  updateMemberPermission: vi.fn(),
  removeTripMember: vi.fn(),
}))
vi.mock('../services/users', () => ({ getUserName: vi.fn() }))

const names: Record<string, string> = { [testUser.id]: 'Gustavo Fidelis', [BIA]: 'Bia Lima' }

function renderTab(role: MemberRole = 'OWNER', tripOverrides: Partial<Trip> = {}) {
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <AuthContext.Provider value={makeAuthValue()}>
        <ExpensesTab
          trip={makeTrip({
            id: 't1',
            createdBy: testUser.id,
            role,
            // Como a API manda: o dia com hora.
            startDate: '2027-07-01T00:00:00.000Z',
            endDate: '2027-07-15T00:00:00.000Z',
            ...tripOverrides,
          })}
        />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

const list = () => screen.findByRole('list', { name: 'Lista de despesas' })
const summary = () => screen.findByRole('region', { name: 'Resumo das despesas' })
const dialog = (name: string) => screen.getByRole('dialog', { name })
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
const button = (name: string) => screen.getByRole('button', { name })
/** O texto com espaços comuns: a moeda usa espaço sem quebra. */
const textOf = (element: Element) => element.textContent!.replace(/\u00a0/g, ' ')

/** Abre a lista suspensa e escolhe uma opção. */
async function choose(scope: HTMLElement, field: string, option: string) {
  await userEvent.click(within(scope).getByRole('combobox', { name: field }))
  await userEvent.click(screen.getByRole('option', { name: option }))
}

async function fill(scope: HTMLElement, label: string, value: string) {
  const field = within(scope).getByLabelText(label)
  await userEvent.clear(field)
  if (value) await userEvent.type(field, value)
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listTripMembers).mockResolvedValue([makeMember({ userId: BIA, permission: 'EDITOR' })])
  vi.mocked(getUserName).mockImplementation(async (id) => names[id] ?? id)
  vi.mocked(listTripExpenses).mockResolvedValue(makePaginatedExpenses())
  vi.mocked(getExpenseSummary).mockResolvedValue(makeExpenseSummary())
})

describe('expenses states', () => {
  it('shows loading skeletons', () => {
    vi.mocked(listTripExpenses).mockReturnValue(new Promise(() => {}))
    vi.mocked(getExpenseSummary).mockReturnValue(new Promise(() => {}))
    renderTab()

    expect(screen.getAllByRole('status').map((item) => item.textContent)).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Carregando o resumo das despesas'),
        expect.stringContaining('Carregando despesas'),
      ]),
    )
  })

  it('shows the error of the list with retry', async () => {
    vi.mocked(listTripExpenses).mockRejectedValueOnce(ApiError.fromResponse(500))
    renderTab()
    expect(await screen.findByRole('alert')).toHaveTextContent('O servidor está com problemas.')

    await userEvent.click(button('Tentar de novo'))

    expect(await list()).toBeInTheDocument()
  })

  it('shows the error of the summary with retry, without hiding the list', async () => {
    vi.mocked(getExpenseSummary).mockRejectedValueOnce(ApiError.fromResponse(500))
    renderTab()
    expect(await screen.findByRole('alert')).toHaveTextContent('O servidor está com problemas.')
    expect(await list()).toBeInTheDocument()

    await userEvent.click(button('Tentar de novo'))

    expect(await summary()).toBeInTheDocument()
  })

  it('invites an editor to register the first expense', async () => {
    vi.mocked(listTripExpenses).mockResolvedValue(makePaginatedExpenses([]))
    renderTab('EDITOR')

    expect(
      await screen.findByRole('heading', { name: 'Nenhuma despesa registrada' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Resumo das despesas' })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar despesa' }))

    expect(dialog('Nova despesa')).toBeInTheDocument()
  })

  it('only informs a viewer that there are no expenses', async () => {
    vi.mocked(listTripExpenses).mockResolvedValue(makePaginatedExpenses([]))
    renderTab('VIEWER')

    expect(
      await screen.findByRole('heading', { name: 'Esta viagem ainda não tem despesas' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('expenses summary and list', () => {
  it('shows the total, who pays whom and the balance of each person', async () => {
    renderTab()
    const card = await summary()

    expect(textOf(card)).toContain('Total gastoR$ 90,00')
    expect(
      within(within(card).getByRole('list', { name: 'Pagamentos para acertar as contas' }))
        .getByRole('listitem')
        .textContent!.replace(/\u00a0/g, ' '),
    ).toBe('Bia Lima paga R$ 45,00 para Gustavo Fidelis (você)')
    const balances = within(
      within(card).getByRole('list', { name: 'Saldo de cada pessoa' }),
    ).getAllByRole('listitem')
    expect(balances.map(textOf)).toEqual([
      expect.stringContaining('Bia LimaPagou R$ 0,00 no totalDeve R$ 45,00'),
      expect.stringContaining(
        'Gustavo Fidelis (você)Pagou R$ 90,00 no totalTem R$ 45,00 a receber',
      ),
    ])
  })

  it('does not turn the initials of who is signed in into "(você)"', async () => {
    renderTab()
    const card = await summary()

    expect(within(card).getByRole('img', { name: 'Gustavo Fidelis' })).toHaveTextContent('GF')
  })

  it('says everybody is even when there is nothing to settle', async () => {
    vi.mocked(getExpenseSummary).mockResolvedValue(makeExpenseSummary({ transfers: [] }))
    renderTab()

    expect(await summary()).toHaveTextContent('Todo mundo está quite. Nada a acertar.')
  })

  it('describes each expense: amount, who paid, when and among whom', async () => {
    renderTab()
    const [row] = within(await list()).getAllByRole('listitem')

    expect(textOf(row)).toContain('Jantar no Bairro Alto')
    expect(textOf(row)).toContain('R$ 90,00')
    expect(textOf(row)).toContain('Pago por Gustavo Fidelis (você) em 3 jul. 2027')
    expect(textOf(row)).toContain(
      'Dividida em partes iguais entre Gustavo Fidelis (você) e Bia Lima',
    )
  })

  it('shows what an expense in another currency is worth in the trip currency', async () => {
    vi.mocked(listTripExpenses).mockResolvedValue(
      makePaginatedExpenses([
        makeExpense({ currency: 'EUR', amount: 5000, exchangeRate: 5.5, description: null }),
      ]),
    )
    renderTab()
    const [row] = within(await list()).getAllByRole('listitem')

    expect(textOf(row)).toContain('Despesa sem descrição')
    expect(textOf(row)).toContain('€ 50,00')
    expect(textOf(row)).toContain('Cerca de R$ 275,00 (1 EUR = 5,5 BRL)')
  })

  it('names somebody who left the trip as a former participant', async () => {
    vi.mocked(listTripExpenses).mockResolvedValue(
      makePaginatedExpenses([
        makeExpense({ payerId: 'ghost', split: { type: 'equal', participants: ['ghost'] } }),
      ]),
    )
    renderTab()

    expect(textOf((await list()).firstElementChild!)).toContain('Pago por Ex-participante')
  })

  it('goes to the next page of expenses', async () => {
    vi.mocked(listTripExpenses).mockResolvedValue(
      makePaginatedExpenses([makeExpense()], { hasNext: true, totalPages: 2 }),
    )
    renderTab()
    await list()

    await userEvent.click(button('Próxima'))

    await waitFor(() =>
      expect(listTripExpenses).toHaveBeenLastCalledWith('t1', { page: 2, limit: 10 }),
    )
  })

  it('has no edit button for a viewer', async () => {
    renderTab('VIEWER')
    await list()

    expect(screen.queryByRole('button', { name: 'Nova despesa' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Editar/ })).not.toBeInTheDocument()
  })
})

describe('registering an expense', () => {
  async function openNew() {
    renderTab()
    await list()
    await waitFor(() => expect(button('Nova despesa')).toBeEnabled())
    await userEvent.click(button('Nova despesa'))
    return dialog('Nova despesa')
  }

  it('starts with the trip currency, who is signed in paying and everybody sharing', async () => {
    const modal = await openNew()

    expect(within(modal).getByLabelText('Valor (BRL)')).toHaveValue('')
    expect(within(modal).getByRole('combobox', { name: 'Quem pagou' })).toHaveTextContent(
      'Gustavo Fidelis (você)',
    )
    expect(
      within(modal)
        .getAllByRole('checkbox')
        .map((box) => (box as HTMLInputElement).checked),
    ).toEqual([true, true])
    expect(within(modal).queryByLabelText(/Taxa de câmbio/)).not.toBeInTheDocument()
  })

  it('records an equal split and closes', async () => {
    vi.mocked(createExpense).mockResolvedValue(makeExpense())
    const modal = await openNew()

    await fill(modal, 'Descrição', 'Táxi')
    await fill(modal, 'Valor (BRL)', '90,50')
    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    await closed()
    expect(createExpense).toHaveBeenCalledWith('t1', {
      payerId: testUser.id,
      amount: 9050,
      currency: 'BRL',
      exchangeRate: null,
      description: 'Táxi',
      spentOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      split: { type: 'equal', participants: [testUser.id, BIA] },
    })
    // A lista, o resumo e o orçamento são buscados de novo.
    await waitFor(() => expect(listTripExpenses).toHaveBeenCalledTimes(2))
    expect(getExpenseSummary).toHaveBeenCalledTimes(2)
  })

  it('explains what is missing instead of sending an incomplete expense', async () => {
    const modal = await openNew()

    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    expect(await within(modal).findByText('Informe o valor da despesa.')).toBeInTheDocument()
    expect(within(modal).getByLabelText('Valor (BRL)')).toHaveFocus()
    expect(createExpense).not.toHaveBeenCalled()
  })

  it('needs at least one person in the split', async () => {
    const modal = await openNew()
    await fill(modal, 'Valor (BRL)', '10')
    for (const box of within(modal).getAllByRole('checkbox')) await userEvent.click(box)

    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    expect(
      await within(modal).findByText('Escolha pelo menos uma pessoa para dividir.'),
    ).toBeInTheDocument()
    expect(createExpense).not.toHaveBeenCalled()
  })

  it('asks for the exchange rate when the currency is not the trip one', async () => {
    vi.mocked(createExpense).mockResolvedValue(makeExpense())
    const modal = await openNew()
    await fill(modal, 'Valor (BRL)', '50')
    await choose(modal, 'Moeda', 'EUR (Euro)')

    expect(within(modal).getByLabelText('Valor (EUR)')).toHaveValue('50')
    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))
    expect(
      await within(modal).findByText('Informe quanto 1 EUR vale em BRL, como 5,5.'),
    ).toBeInTheDocument()

    await fill(modal, 'Taxa de câmbio (1 EUR em BRL)', '5,5')
    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    await closed()
    expect(createExpense).toHaveBeenCalledWith(
      't1',
      expect.objectContaining({ amount: 5000, currency: 'EUR', exchangeRate: 5.5 }),
    )
  })

  it('splits by agreed values, checking that they add up', async () => {
    vi.mocked(createExpense).mockResolvedValue(makeExpense())
    const modal = await openNew()
    await fill(modal, 'Valor (BRL)', '90')
    await choose(modal, 'Forma de divisão', 'Valores combinados')

    await fill(modal, `Valor de Gustavo Fidelis (você)`, '50')
    await fill(modal, 'Valor de Bia Lima', '30')
    expect(modal).toHaveTextContent('Soma dos valores: R$ 80,00')
    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))
    expect(
      await within(modal).findByText(
        /A soma dos valores precisa ser igual ao total\. Faltam R\$.10,00\./,
      ),
    ).toBeInTheDocument()

    await fill(modal, 'Valor de Bia Lima', '40')
    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    await closed()
    expect(createExpense).toHaveBeenCalledWith(
      't1',
      expect.objectContaining({
        amount: 9000,
        split: {
          type: 'exact',
          shares: [
            { participant: testUser.id, amount: 5000 },
            { participant: BIA, amount: 4000 },
          ],
        },
      }),
    )
  })

  it('splits by weights', async () => {
    vi.mocked(createExpense).mockResolvedValue(makeExpense())
    const modal = await openNew()
    await fill(modal, 'Valor (BRL)', '90')
    await choose(modal, 'Forma de divisão', 'Proporcional')

    await fill(modal, 'Peso de Gustavo Fidelis (você)', '2')
    await fill(modal, 'Peso de Bia Lima', '1')
    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    await closed()
    expect(createExpense).toHaveBeenCalledWith(
      't1',
      expect.objectContaining({
        split: {
          type: 'proportional',
          weights: [
            { participant: testUser.id, weight: 2 },
            { participant: BIA, weight: 1 },
          ],
        },
      }),
    )
  })

  it('shows what the API refused and keeps the window open', async () => {
    vi.mocked(createExpense).mockRejectedValue(ApiError.fromResponse(500))
    const modal = await openNew()
    await fill(modal, 'Valor (BRL)', '90')

    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    expect(await within(modal).findByRole('alert')).toHaveTextContent(
      'O servidor está com problemas.',
    )
    expect(dialog('Nova despesa')).toBeInTheDocument()
  })

  it('cancels without saving', async () => {
    const modal = await openNew()

    await userEvent.click(within(modal).getByRole('button', { name: 'Cancelar' }))

    await closed()
    expect(createExpense).not.toHaveBeenCalled()
  })
})

describe('the date of an expense', () => {
  async function openNew(tripOverrides: Partial<Trip> = {}) {
    renderTab('OWNER', tripOverrides)
    await list()
    await waitFor(() => expect(button('Nova despesa')).toBeEnabled())
    await userEvent.click(button('Nova despesa'))
    return dialog('Nova despesa')
  }

  it('starts on a day of the trip and says the days must be inside it', async () => {
    vi.mocked(createExpense).mockResolvedValue(makeExpense())
    const modal = await openNew()
    await fill(modal, 'Valor (BRL)', '10')

    expect(modal).toHaveTextContent('Dentro das datas da viagem.')
    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    await closed()
    const { spentOn } = vi.mocked(createExpense).mock.calls[0][1]
    // Só o dia, sem a hora que a API manda junto com as datas da viagem.
    expect(spentOn).toMatch(/^2027-07-(0[1-9]|1[0-5])$/)
  })

  it('blocks the days outside the trip in the calendar', async () => {
    const modal = await openNew()

    await userEvent.click(within(modal).getByRole('combobox', { name: 'Data' }))

    expect(screen.getByRole('grid', { name: 'Julho de 2027' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2 de julho de 2027' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '15 de julho de 2027' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '16 de julho de 2027' })).toBeDisabled()
  })

  it('does not limit the date when the trip has no dates yet', async () => {
    const modal = await openNew({ startDate: null, endDate: null })

    expect(modal).not.toHaveTextContent('Dentro das datas da viagem.')
  })

  it('refuses to save an expense of a day outside the trip', async () => {
    vi.mocked(listTripExpenses).mockResolvedValue(
      makePaginatedExpenses([makeExpense({ spentOn: '2027-08-20' })]),
    )
    renderTab()
    await list()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Editar Jantar no Bairro Alto' }),
    )
    const modal = dialog('Editar despesa')

    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    expect(
      await within(modal).findByText(
        'A despesa precisa ser de um dia da viagem, de 1 jul. 2027 a 15 jul. 2027.',
      ),
    ).toBeInTheDocument()
    expect(updateExpense).not.toHaveBeenCalled()
  })
})

describe('changing an expense', () => {
  async function openEdit(expense = makeExpense()) {
    vi.mocked(listTripExpenses).mockResolvedValue(makePaginatedExpenses([expense]))
    renderTab()
    await list()
    await userEvent.click(
      await screen.findByRole('button', { name: `Editar ${expense.description}` }),
    )
    return dialog('Editar despesa')
  }

  it('fills the window with the expense and saves what changed', async () => {
    vi.mocked(updateExpense).mockResolvedValue(makeExpense())
    const modal = await openEdit()

    expect(within(modal).getByLabelText('Descrição')).toHaveValue('Jantar no Bairro Alto')
    expect(within(modal).getByLabelText('Valor (BRL)')).toHaveValue('90')
    await fill(modal, 'Valor (BRL)', '120')
    await userEvent.click(within(modal).getByRole('button', { name: 'Salvar' }))

    await closed()
    expect(updateExpense).toHaveBeenCalledWith(
      'e1',
      expect.objectContaining({
        amount: 12000,
        payerId: testUser.id,
        description: 'Jantar no Bairro Alto',
        spentOn: '2027-07-03',
        split: { type: 'equal', participants: [testUser.id, BIA] },
      }),
    )
    expect(createExpense).not.toHaveBeenCalled()
  })

  it('keeps somebody who left the trip in the list, so the API can say what is wrong', async () => {
    const modal = await openEdit(
      makeExpense({ payerId: 'ghost', split: { type: 'equal', participants: ['ghost', BIA] } }),
    )

    expect(within(modal).getByRole('checkbox', { name: 'Ex-participante' })).toBeChecked()
    expect(within(modal).getByRole('combobox', { name: 'Quem pagou' })).toHaveTextContent(
      'Ex-participante',
    )
  })

  it('deletes only after the confirmation', async () => {
    vi.mocked(deleteExpense).mockResolvedValue(undefined)
    const modal = await openEdit()

    await userEvent.click(within(modal).getByRole('button', { name: 'Excluir despesa' }))
    const confirmation = dialog('Excluir a despesa?')
    expect(deleteExpense).not.toHaveBeenCalled()
    await userEvent.click(within(confirmation).getByRole('button', { name: 'Excluir' }))

    await closed()
    expect(deleteExpense).toHaveBeenCalledWith('e1')
    await waitFor(() => expect(listTripExpenses).toHaveBeenCalledTimes(2))
  })

  it('keeps the expense when the confirmation is cancelled', async () => {
    const modal = await openEdit()
    await userEvent.click(within(modal).getByRole('button', { name: 'Excluir despesa' }))

    await userEvent.click(
      within(dialog('Excluir a despesa?')).getByRole('button', { name: 'Cancelar' }),
    )

    expect(screen.queryByRole('dialog', { name: 'Excluir a despesa?' })).not.toBeInTheDocument()
    expect(dialog('Editar despesa')).toBeInTheDocument()
    expect(deleteExpense).not.toHaveBeenCalled()
  })

  it('shows why an expense could not be deleted', async () => {
    vi.mocked(deleteExpense).mockRejectedValue(ApiError.fromResponse(403))
    const modal = await openEdit()
    await userEvent.click(within(modal).getByRole('button', { name: 'Excluir despesa' }))

    await userEvent.click(
      within(dialog('Excluir a despesa?')).getByRole('button', { name: 'Excluir' }),
    )

    expect(await within(dialog('Excluir a despesa?')).findByRole('alert')).toHaveTextContent(
      'Você não tem permissão',
    )
  })
})
