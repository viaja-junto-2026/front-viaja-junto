import { describe, expect, it } from 'vitest'
import { BIA, CAIO, makeExpense } from '../test/expenses'
import {
  checkExpenseForm,
  defaultSpentOn,
  describeSplit,
  emptyExpenseForm,
  expenseToForm,
  formatExchangeRate,
  joinNames,
  splitParticipants,
  spentOnProblem,
  sumOfAgreedShares,
  valueInTripCurrency,
  type ExpenseForm,
} from './expenses'

const people = ['ana', BIA, CAIO]
const names: Record<string, string> = { ana: 'Ana', [BIA]: 'Bia', [CAIO]: 'Caio' }
const nameOf = (id: string) => names[id]

/** Formulário válido: R$ 90,00 pagos pela Ana e divididos entre as três pessoas. */
function form(overrides: Partial<ExpenseForm> = {}): ExpenseForm {
  return { ...emptyExpenseForm(people, 'ana', 'BRL', '2027-07-03'), amount: '90', ...overrides }
}

const withShares = (splitType: ExpenseForm['splitType'], values: Record<string, string>) =>
  form({
    splitType,
    shares: Object.fromEntries(
      people.map((id) => [id, { included: id in values, value: values[id] ?? '' }]),
    ),
  })

describe('emptyExpenseForm', () => {
  it('starts in the trip currency, paid by whoever is signed in and split among everyone', () => {
    expect(emptyExpenseForm(people, BIA, 'BRL', '2027-07-03')).toEqual({
      description: '',
      amount: '',
      currency: 'BRL',
      exchangeRate: '',
      payerId: BIA,
      spentOn: '2027-07-03',
      splitType: 'equal',
      shares: {
        ana: { included: true, value: '' },
        [BIA]: { included: true, value: '' },
        [CAIO]: { included: true, value: '' },
      },
    })
  })

  it('falls back to the first person when who is signed in is not on the trip', () => {
    expect(emptyExpenseForm(people, 'outsider', 'BRL', '2027-07-03').payerId).toBe('ana')
    expect(emptyExpenseForm([], undefined, 'BRL', '2027-07-03').payerId).toBe('')
  })
})

describe('expenseToForm', () => {
  it('fills the form of an equal split with the people who share it', () => {
    const result = expenseToForm(
      makeExpense({ payerId: 'ana', split: { type: 'equal', participants: ['ana', CAIO] } }),
      people,
    )

    expect(result).toMatchObject({
      description: 'Jantar no Bairro Alto',
      amount: '90',
      payerId: 'ana',
      spentOn: '2027-07-03',
      splitType: 'equal',
      shares: {
        ana: { included: true },
        [BIA]: { included: false },
        [CAIO]: { included: true },
      },
    })
  })

  it('writes the agreed values and the weights back as text', () => {
    const exact = expenseToForm(
      makeExpense({
        amount: 9050,
        split: {
          type: 'exact',
          shares: [
            { participant: 'ana', amount: 5050 },
            { participant: BIA, amount: 4000 },
          ],
        },
      }),
      people,
    )
    const proportional = expenseToForm(
      makeExpense({
        split: {
          type: 'proportional',
          weights: [
            { participant: 'ana', weight: 2.5 },
            { participant: BIA, weight: 1 },
          ],
        },
      }),
      people,
    )

    expect(exact.shares.ana).toEqual({ included: true, value: '50,5' })
    expect(exact.shares[BIA]).toEqual({ included: true, value: '40' })
    expect(proportional.shares.ana).toEqual({ included: true, value: '2,5' })
  })

  it('keeps the exchange rate, the currency and an empty date', () => {
    const result = expenseToForm(
      makeExpense({ currency: 'EUR', exchangeRate: 5.5, spentOn: null, description: null }),
      people,
    )

    expect(result).toMatchObject({
      currency: 'EUR',
      exchangeRate: '5,5',
      spentOn: null,
      description: '',
    })
  })
})

describe('checkExpenseForm', () => {
  it('builds the request of an equal split in the smallest unit', () => {
    const { input, errors } = checkExpenseForm(
      form({ description: '  Jantar  ', amount: '90,50' }),
      people,
      'BRL',
    )

    expect(Object.values(errors).some(Boolean)).toBe(false)
    expect(input).toEqual({
      payerId: 'ana',
      amount: 9050,
      currency: 'BRL',
      exchangeRate: null,
      description: 'Jantar',
      spentOn: '2027-07-03',
      split: { type: 'equal', participants: people },
    })
  })

  it('only splits among the people who are chosen', () => {
    const { input } = checkExpenseForm(withShares('equal', { ana: '', [CAIO]: '' }), people, 'BRL')

    expect(input?.split).toEqual({ type: 'equal', participants: ['ana', CAIO] })
  })

  it.each([
    ['', 'Informe o valor da despesa.'],
    ['abc', 'Informe um valor como 90 ou 90,50.'],
    ['0', 'O valor precisa ser maior que zero.'],
    ['30.000.000,00', 'O valor máximo é R$ 20.000.000,00.'],
  ])('rejects the amount "%s"', (amount, message) => {
    const { input, errors } = checkExpenseForm(form({ amount }), people, 'BRL')

    expect(errors.amount).toBe(message)
    expect(input).toBeUndefined()
  })

  it('asks for a whole amount in a currency without cents', () => {
    const { errors } = checkExpenseForm(form({ currency: 'JPY', amount: '9,50' }), people, 'JPY')

    expect(errors.amount).toBe('Informe um valor inteiro, sem centavos, como 9.000.')
  })

  it('asks for the exchange rate only for another currency', () => {
    const same = checkExpenseForm(form({ exchangeRate: 'lixo' }), people, 'BRL')
    const foreign = checkExpenseForm(form({ currency: 'EUR', exchangeRate: '' }), people, 'BRL')
    const valid = checkExpenseForm(form({ currency: 'EUR', exchangeRate: '5,5' }), people, 'BRL')

    expect(same.errors.exchangeRate).toBeUndefined()
    expect(same.input?.exchangeRate).toBeNull()
    expect(foreign.errors.exchangeRate).toBe('Informe quanto 1 EUR vale em BRL, como 5,5.')
    expect(valid.input).toMatchObject({ currency: 'EUR', exchangeRate: 5.5 })
  })

  it('rejects a zero rate', () => {
    const { errors } = checkExpenseForm(form({ currency: 'EUR', exchangeRate: '0' }), people, 'BRL')

    expect(errors.exchangeRate).toBeDefined()
  })

  it('needs somebody who paid, and a description within the limit', () => {
    const { errors } = checkExpenseForm(
      form({ payerId: 'stranger', description: 'x'.repeat(501) }),
      people,
      'BRL',
    )

    expect(errors.payerId).toBe('Escolha quem pagou.')
    expect(errors.description).toBe('Use até 500 caracteres.')
  })

  it('needs at least one person in the split', () => {
    const { errors, input } = checkExpenseForm(withShares('equal', {}), people, 'BRL')

    expect(errors.split).toBe('Escolha pelo menos uma pessoa para dividir.')
    expect(input).toBeUndefined()
  })

  describe('agreed values', () => {
    it('accepts values that add up to the total', () => {
      const { input } = checkExpenseForm(
        withShares('exact', { ana: '50', [BIA]: '40' }),
        people,
        'BRL',
      )

      expect(input?.split).toEqual({
        type: 'exact',
        shares: [
          { participant: 'ana', amount: 5000 },
          { participant: BIA, amount: 4000 },
        ],
      })
    })

    it('tells how much is missing or over', () => {
      const missing = checkExpenseForm(
        withShares('exact', { ana: '50', [BIA]: '30' }),
        people,
        'BRL',
      )
      const over = checkExpenseForm(withShares('exact', { ana: '50', [BIA]: '45' }), people, 'BRL')

      expect(missing.errors.split).toBe(
        'A soma dos valores precisa ser igual ao total. Faltam R$ 10,00.',
      )
      expect(over.errors.split).toBe(
        'A soma dos valores precisa ser igual ao total. Passou R$ 5,00.',
      )
    })

    it('asks for the value of every chosen person', () => {
      const { errors } = checkExpenseForm(
        withShares('exact', { ana: '90', [BIA]: '' }),
        people,
        'BRL',
      )

      expect(errors.split).toBe('Informe quanto cada pessoa escolhida deve pagar.')
    })

    it('adds up what is typed so far, ignoring what is not a value yet', () => {
      expect(
        sumOfAgreedShares(withShares('exact', { ana: '50,5', [BIA]: 'x', [CAIO]: '10' })),
      ).toBe(6050)
      expect(sumOfAgreedShares(withShares('exact', { ana: '10' }))).toBe(1000)
    })
  })

  describe('weights', () => {
    it('accepts positive weights', () => {
      const { input } = checkExpenseForm(
        withShares('proportional', { ana: '2,5', [BIA]: '1' }),
        people,
        'BRL',
      )

      expect(input?.split).toEqual({
        type: 'proportional',
        weights: [
          { participant: 'ana', weight: 2.5 },
          { participant: BIA, weight: 1 },
        ],
      })
    })

    it.each(['', '0', 'x'])('rejects the weight "%s"', (weight) => {
      const { errors } = checkExpenseForm(
        withShares('proportional', { ana: weight }),
        people,
        'BRL',
      )

      expect(errors.split).toBe('Informe o peso de cada pessoa escolhida, maior que zero.')
    })
  })
})

const trip = { startDate: '2027-07-01', endDate: '2027-07-15' }
const noDates = { startDate: null, endDate: null }

describe('the date of an expense', () => {
  it('starts on today, or on the day of the trip closest to it', () => {
    expect(defaultSpentOn('2027-07-05', trip)).toBe('2027-07-05')
    expect(defaultSpentOn('2027-06-20', trip)).toBe('2027-07-01')
    expect(defaultSpentOn('2027-08-01', trip)).toBe('2027-07-15')
    expect(defaultSpentOn('2027-08-01', noDates)).toBe('2027-08-01')
    expect(defaultSpentOn('2027-06-20', { startDate: null, endDate: '2027-07-15' })).toBe(
      '2027-06-20',
    )
  })

  it('accepts any day of the trip, including the first and the last', () => {
    expect(spentOnProblem('2027-07-01', trip)).toBeUndefined()
    expect(spentOnProblem('2027-07-15', trip)).toBeUndefined()
    expect(spentOnProblem(null, trip)).toBeUndefined()
    expect(spentOnProblem('2030-01-01', noDates)).toBeUndefined()
  })

  it('refuses a day outside the trip, saying which days are valid', () => {
    const message = 'A despesa precisa ser de um dia da viagem, de 1 jul. 2027 a 15 jul. 2027.'

    expect(spentOnProblem('2027-06-30', trip)).toBe(message)
    expect(spentOnProblem('2027-07-16', trip)).toBe(message)
  })

  it('explains a trip that has only one of the dates', () => {
    expect(spentOnProblem('2027-06-30', { startDate: '2027-07-01', endDate: null })).toBe(
      'A despesa não pode ser antes do início da viagem, em 1 jul. 2027.',
    )
    expect(spentOnProblem('2027-07-16', { startDate: null, endDate: '2027-07-15' })).toBe(
      'A despesa não pode ser depois do fim da viagem, em 15 jul. 2027.',
    )
  })

  it('stops the form from being sent with a day outside the trip', () => {
    const outside = checkExpenseForm(form({ spentOn: '2027-08-01' }), people, 'BRL', trip)
    const inside = checkExpenseForm(form({ spentOn: '2027-07-10' }), people, 'BRL', trip)
    const unlimited = checkExpenseForm(form({ spentOn: '2027-08-01' }), people, 'BRL')

    expect(outside.errors.spentOn).toContain('de um dia da viagem')
    expect(outside.input).toBeUndefined()
    expect(inside.input?.spentOn).toBe('2027-07-10')
    expect(unlimited.input?.spentOn).toBe('2027-08-01')
  })
})

describe('describing an expense', () => {
  it('joins names in a sentence', () => {
    expect(joinNames(['Ana'])).toBe('Ana')
    expect(joinNames(['Ana', 'Bia'])).toBe('Ana e Bia')
    expect(joinNames(['Ana', 'Bia', 'Caio'])).toBe('Ana, Bia e Caio')
  })

  it('lists who takes part in each kind of split', () => {
    expect(splitParticipants({ type: 'equal', participants: ['ana'] })).toEqual(['ana'])
    expect(splitParticipants({ type: 'equal' })).toEqual([])
    expect(splitParticipants({ type: 'exact', shares: [{ participant: BIA, amount: 1 }] })).toEqual(
      [BIA],
    )
    expect(
      splitParticipants({ type: 'proportional', weights: [{ participant: CAIO, weight: 1 }] }),
    ).toEqual([CAIO])
  })

  it('says how the expense was split', () => {
    expect(describeSplit({ type: 'equal', participants: ['ana', BIA] }, nameOf)).toBe(
      'Dividida em partes iguais entre Ana e Bia',
    )
    expect(
      describeSplit({ type: 'exact', shares: [{ participant: CAIO, amount: 1 }] }, nameOf),
    ).toBe('Valores combinados entre Caio')
    expect(
      describeSplit({ type: 'proportional', weights: [{ participant: 'ana', weight: 1 }] }, nameOf),
    ).toBe('Dividida proporcionalmente entre Ana')
  })

  it('writes an exchange rate the Brazilian way', () => {
    expect(formatExchangeRate(5.5)).toBe('5,5')
    expect(formatExchangeRate(0.0067)).toBe('0,0067')
  })

  it('converts a foreign expense with its rate, and nothing when it is already in the trip currency', () => {
    expect(
      valueInTripCurrency(makeExpense({ currency: 'EUR', amount: 5000, exchangeRate: 5.5 }), 'BRL'),
    ).toBe(27500)
    expect(valueInTripCurrency(makeExpense(), 'BRL')).toBeNull()
    expect(
      valueInTripCurrency(makeExpense({ currency: 'EUR', exchangeRate: null }), 'BRL'),
    ).toBeNull()
  })
})
