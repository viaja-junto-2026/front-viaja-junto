import type { ExpenseInput, ExpenseSplit, TripExpense } from '../services/expenses'
import { formatCurrencyFromMinor, formatDate } from './format'
import {
  fromMinorUnits,
  minorDigits,
  minorToText,
  parseDecimal,
  parseMinorUnits,
  toMinorUnits,
} from './money'

/** O maior valor que a API aceita em uma despesa, na menor unidade da moeda. */
export const MAX_EXPENSE_AMOUNT = 2_000_000_000
const MAX_DESCRIPTION = 500
const MAX_RATE = 1_000_000_000
const RATE_DECIMALS = 8
const WEIGHT_DECIMALS = 6

/** As datas da viagem, `AAAA-MM-DD`. Uma viagem pode ainda não ter datas. */
export type TripDates = { startDate: string | null; endDate: string | null }

export type SplitType = ExpenseSplit['type']

export const splitTypeLabels: Record<SplitType, string> = {
  equal: 'Em partes iguais',
  exact: 'Valores combinados',
  proportional: 'Proporcional',
}

/** O que o formulário guarda de cada pessoa: se entra na divisão e o valor ou o peso dela. */
export type PersonShare = { included: boolean; value: string }

/** Os campos do formulário de despesa, todos como texto, do jeito que a pessoa digita. */
export type ExpenseForm = {
  description: string
  amount: string
  currency: string
  exchangeRate: string
  payerId: string
  spentOn: string | null
  splitType: SplitType
  shares: Record<string, PersonShare>
}

export type ExpenseField =
  'description' | 'amount' | 'currency' | 'exchangeRate' | 'payerId' | 'spentOn' | 'split'

export const EXPENSE_FIELDS = [
  'description',
  'amount',
  'currency',
  'exchangeRate',
  'payerId',
  'spentOn',
  'split',
] as const satisfies readonly ExpenseField[]

/** O dia que a despesa nova começa marcando: hoje, ou o dia da viagem mais perto de hoje. */
export function defaultSpentOn(today: string, { startDate, endDate }: TripDates): string {
  if (startDate && today < startDate) return startDate
  if (endDate && today > endDate) return endDate
  return today
}

/** O que dizer de uma data fora da viagem; `undefined` se ela está dentro (ou não há data). */
export function spentOnProblem(spentOn: string | null, { startDate, endDate }: TripDates) {
  if (!spentOn) return undefined
  const outside = (startDate && spentOn < startDate) || (endDate && spentOn > endDate)
  if (!outside) return undefined
  if (startDate && endDate) {
    return `A despesa precisa ser de um dia da viagem, de ${formatDate(startDate)} a ${formatDate(endDate)}.`
  }
  return startDate
    ? `A despesa não pode ser antes do início da viagem, em ${formatDate(startDate)}.`
    : `A despesa não pode ser depois do fim da viagem, em ${formatDate(endDate!)}.`
}

/** Formulário de uma despesa nova: a moeda da viagem, quem está logado pagando e todo mundo dividindo. */
export function emptyExpenseForm(
  personIds: string[],
  selfId: string | undefined,
  currency: string,
  today: string,
): ExpenseForm {
  return {
    description: '',
    amount: '',
    currency,
    exchangeRate: '',
    payerId: selfId && personIds.includes(selfId) ? selfId : (personIds[0] ?? ''),
    spentOn: today,
    splitType: 'equal',
    shares: Object.fromEntries(personIds.map((id) => [id, { included: true, value: '' }])),
  }
}

/** Formulário de uma despesa que já existe, para editar. */
export function expenseToForm(expense: TripExpense, personIds: string[]): ExpenseForm {
  const { split, currency } = expense
  const shares: Record<string, PersonShare> = Object.fromEntries(
    personIds.map((id) => [id, { included: false, value: '' }]),
  )
  const include = (id: string, value = '') => {
    shares[id] = { included: true, value }
  }

  if (split.type === 'equal') split.participants?.forEach((id) => include(id))
  if (split.type === 'exact') {
    split.shares?.forEach(({ participant, amount }) =>
      include(participant, minorToText(amount, currency)),
    )
  }
  if (split.type === 'proportional') {
    split.weights?.forEach(({ participant, weight }) =>
      include(participant, String(weight).replace('.', ',')),
    )
  }

  return {
    description: expense.description ?? '',
    amount: minorToText(expense.amount, currency),
    currency,
    exchangeRate:
      expense.exchangeRate === null ? '' : String(expense.exchangeRate).replace('.', ','),
    payerId: expense.payerId,
    spentOn: expense.spentOn ? expense.spentOn.slice(0, 10) : null,
    splitType: split.type,
    shares,
  }
}

/** Quanto os valores combinados somam até agora, na menor unidade da moeda. */
export function sumOfAgreedShares(form: ExpenseForm): number {
  return Object.values(form.shares)
    .filter((share) => share.included)
    .reduce((sum, share) => sum + (parseMinorUnits(share.value, form.currency) ?? 0), 0)
}

export type ExpenseCheck = {
  /** Os dados prontos para enviar; só existem quando não há erro. */
  input?: ExpenseInput
  errors: Partial<Record<ExpenseField, string>>
}

function amountProblem(text: string, currency: string): string | undefined {
  if (!text.trim()) return 'Informe o valor da despesa.'
  const minor = parseMinorUnits(text, currency)
  if (minor === null) {
    return minorDigits(currency) === 0
      ? `Informe um valor inteiro, sem centavos, como 9.000.`
      : 'Informe um valor como 90 ou 90,50.'
  }
  if (minor <= 0) return 'O valor precisa ser maior que zero.'
  if (minor > MAX_EXPENSE_AMOUNT) {
    return `O valor máximo é ${formatCurrencyFromMinor(MAX_EXPENSE_AMOUNT, currency)}.`
  }
  return undefined
}

function buildSplit(
  form: ExpenseForm,
  personIds: string[],
  amount: number | null,
): { split?: ExpenseSplit; error?: string } {
  const chosen = personIds.filter((id) => form.shares[id]?.included)
  if (chosen.length === 0) return { error: 'Escolha pelo menos uma pessoa para dividir.' }

  if (form.splitType === 'equal') return { split: { type: 'equal', participants: chosen } }

  if (form.splitType === 'exact') {
    const values = chosen.map((id) => parseMinorUnits(form.shares[id].value, form.currency))
    if (values.some((value) => value === null)) {
      return { error: 'Informe quanto cada pessoa escolhida deve pagar.' }
    }
    const shares = chosen.map((participant, index) => ({ participant, amount: values[index]! }))
    const total = shares.reduce((sum, share) => sum + share.amount, 0)
    if (amount !== null && total !== amount) {
      const difference = formatCurrencyFromMinor(Math.abs(amount - total), form.currency)
      return {
        error:
          total < amount
            ? `A soma dos valores precisa ser igual ao total. Faltam ${difference}.`
            : `A soma dos valores precisa ser igual ao total. Passou ${difference}.`,
      }
    }
    return { split: { type: 'exact', shares } }
  }

  const weights = chosen.map((id) => parseDecimal(form.shares[id].value, WEIGHT_DECIMALS))
  if (weights.some((weight) => weight === null || weight <= 0)) {
    return { error: 'Informe o peso de cada pessoa escolhida, maior que zero.' }
  }
  return {
    split: {
      type: 'proportional',
      weights: chosen.map((participant, index) => ({ participant, weight: weights[index]! })),
    },
  }
}

/**
 * Confere o formulário e, estando tudo certo, monta os dados da API: valor na menor unidade
 * da moeda, taxa só para outra moeda e a divisão só com as pessoas escolhidas.
 */
export function checkExpenseForm(
  form: ExpenseForm,
  personIds: string[],
  tripCurrency: string,
  tripDates: TripDates = { startDate: null, endDate: null },
): ExpenseCheck {
  const errors: ExpenseCheck['errors'] = {}
  const isForeign = form.currency !== tripCurrency

  errors.amount = amountProblem(form.amount, form.currency)
  const amount = errors.amount ? null : parseMinorUnits(form.amount, form.currency)

  let exchangeRate: number | null = null
  if (isForeign) {
    exchangeRate = parseDecimal(form.exchangeRate, RATE_DECIMALS)
    if (exchangeRate === null || exchangeRate <= 0 || exchangeRate > MAX_RATE) {
      errors.exchangeRate = `Informe quanto 1 ${form.currency} vale em ${tripCurrency}, como 5,5.`
      exchangeRate = null
    }
  }

  if (!personIds.includes(form.payerId)) errors.payerId = 'Escolha quem pagou.'
  errors.spentOn = spentOnProblem(form.spentOn, tripDates)
  if (form.description.length > MAX_DESCRIPTION) {
    errors.description = `Use até ${MAX_DESCRIPTION} caracteres.`
  }

  const { split, error } = buildSplit(form, personIds, amount)
  errors.split = error

  if (Object.values(errors).some(Boolean) || amount === null || !split) return { errors }
  return {
    errors,
    input: {
      payerId: form.payerId,
      amount,
      currency: form.currency,
      exchangeRate,
      description: form.description.trim(),
      spentOn: form.spentOn,
      split,
    },
  }
}

/** A taxa de câmbio como a pessoa a escreve: `5,5`, `0,0067`. */
export function formatExchangeRate(rate: number): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: RATE_DECIMALS }).format(rate)
}

/** Nomes em uma frase: `Ana`, `Ana e Bia`, `Ana, Bia e Caio`. */
export function joinNames(names: string[]): string {
  return new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' }).format(names)
}

/** Quem entra na divisão de uma despesa. */
export function splitParticipants(split: ExpenseSplit): string[] {
  if (split.type === 'equal') return split.participants ?? []
  if (split.type === 'exact') return (split.shares ?? []).map((share) => share.participant)
  return (split.weights ?? []).map((item) => item.participant)
}

/** Como a despesa foi dividida, em uma frase: `Dividida em partes iguais entre Ana e Bia`. */
export function describeSplit(split: ExpenseSplit, nameOf: (userId: string) => string): string {
  const names = joinNames(splitParticipants(split).map(nameOf))
  if (split.type === 'equal') return `Dividida em partes iguais entre ${names}`
  if (split.type === 'exact') return `Valores combinados entre ${names}`
  return `Dividida proporcionalmente entre ${names}`
}

/**
 * Quanto uma despesa em outra moeda vale na moeda da viagem, pela taxa informada. É uma
 * aproximação do que a API usa nas contas; `null` se a despesa já está na moeda da viagem.
 */
export function valueInTripCurrency(expense: TripExpense, tripCurrency: string): number | null {
  if (expense.currency === tripCurrency || expense.exchangeRate === null) return null
  return toMinorUnits(
    fromMinorUnits(expense.amount, expense.currency) * expense.exchangeRate,
    tripCurrency,
  )
}
