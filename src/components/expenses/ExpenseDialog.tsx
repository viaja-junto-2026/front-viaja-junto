import { useState, type FormEvent } from 'react'
import { useExpenseMutations } from '../../hooks/useExpenses'
import { useFormFields } from '../../hooks/useFormFields'
import type { TripExpense } from '../../services/expenses'
import { todayIso } from '../../utils/calendar'
import { getErrorMessage } from '../../utils/errorMessages'
import {
  checkExpenseForm,
  defaultSpentOn,
  emptyExpenseForm,
  EXPENSE_FIELDS,
  expenseToForm,
  splitTypeLabels,
  sumOfAgreedShares,
  type ExpenseField,
  type ExpenseForm,
  type SplitType,
  type TripDates,
} from '../../utils/expenses'
import { formatCurrencyFromMinor } from '../../utils/format'
import { currencyOptions } from '../trips/currencyOptions'
import { Alert } from '../ui/Alert'
import { Checkbox } from '../ui/Checkbox'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { DatePicker } from '../ui/DatePicker'
import { FormActions } from '../ui/FormActions'
import { Input } from '../ui/Input'
import { Modal } from '../ui/Modal'
import { Select } from '../ui/Select'

const splitOptions = (Object.keys(splitTypeLabels) as SplitType[]).map((value) => ({
  value,
  label: splitTypeLabels[value],
}))

const splitHelp: Record<SplitType, string> = {
  equal: 'Cada pessoa escolhida paga a mesma parte.',
  exact: 'Informe quanto cada pessoa escolhida deve pagar. A soma tem que ser igual ao total.',
  proportional: 'Informe um peso para cada pessoa, como porcentagem ou número de noites.',
}

/** Uma pessoa que pode entrar na divisão. */
export type ExpensePerson = { userId: string; name: string }

type ExpenseDialogProps = {
  tripId: string
  /** Moeda da viagem: é a moeda padrão da despesa. */
  tripCurrency: string
  /** A data de uma despesa precisa cair dentro das datas da viagem. */
  tripDates: TripDates
  /** As pessoas da viagem: quem pode pagar e quem pode dividir. */
  people: ExpensePerson[]
  /** Quem está logado, escolhido como quem pagou numa despesa nova. */
  selfId?: string
  /** A despesa a editar; sem ela, a janela registra uma nova. */
  expense?: TripExpense
  onClose: () => void
}

/** Registra ou altera uma despesa; ao alterar, também dá para excluí-la. */
export function ExpenseDialog({
  tripId,
  tripCurrency,
  tripDates,
  people,
  selfId,
  expense,
  onClose,
}: ExpenseDialogProps) {
  const [confirming, setConfirming] = useState(false)
  const { save, remove } = useExpenseMutations(tripId)
  const personIds = people.map((person) => person.userId)
  const { values, formRef, generalError, errorOf, change, check } = useFormFields<
    ExpenseForm,
    ExpenseField
  >({
    initialValues: expense
      ? expenseToForm(expense, personIds)
      : emptyExpenseForm(personIds, selfId, tripCurrency, defaultSpentOn(todayIso(), tripDates)),
    error: save.error,
    fields: EXPENSE_FIELDS,
  })
  const isForeign = values.currency !== tripCurrency

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = checkExpenseForm(values, personIds, tripCurrency, tripDates)
    if (!check(result.errors) || !result.input) return
    save.mutate({ id: expense?.id, input: result.input }, { onSuccess: onClose })
  }

  function changeShare(userId: string, changes: Partial<ExpenseForm['shares'][string]>) {
    change('shares', {
      ...values.shares,
      [userId]: { ...values.shares[userId], ...changes },
    })
  }

  const needsValue = values.splitType !== 'equal'

  return (
    <>
      <Modal open onClose={onClose} title={expense ? 'Editar despesa' : 'Nova despesa'}>
        <form
          ref={formRef}
          noValidate
          aria-label="Dados da despesa"
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
        >
          <Input
            label="Descrição"
            placeholder="Ex.: Jantar no Bairro Alto"
            autoComplete="off"
            value={values.description}
            error={errorOf('description')}
            onChange={(event) => change('description', event.target.value)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={`Valor (${values.currency})`}
              inputMode="decimal"
              autoComplete="off"
              placeholder="Ex.: 90,00"
              value={values.amount}
              error={errorOf('amount')}
              onChange={(event) => change('amount', event.target.value)}
            />
            <Select
              label="Moeda"
              options={currencyOptions(tripCurrency)}
              value={values.currency}
              error={errorOf('currency')}
              onChange={(value) => change('currency', value)}
            />
          </div>

          {isForeign && (
            <Input
              label={`Taxa de câmbio (1 ${values.currency} em ${tripCurrency})`}
              inputMode="decimal"
              autoComplete="off"
              placeholder="Ex.: 5,5"
              helperText={`Quanto 1 ${values.currency} valia em ${tripCurrency} quando você pagou.`}
              value={values.exchangeRate}
              error={errorOf('exchangeRate')}
              onChange={(event) => change('exchangeRate', event.target.value)}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Quem pagou"
              options={people.map((person) => ({ value: person.userId, label: person.name }))}
              value={values.payerId}
              error={errorOf('payerId')}
              onChange={(value) => change('payerId', value)}
            />
            <DatePicker
              label="Data"
              value={values.spentOn}
              min={tripDates.startDate ?? undefined}
              max={tripDates.endDate ?? undefined}
              helperText={
                tripDates.startDate || tripDates.endDate ? 'Dentro das datas da viagem.' : undefined
              }
              error={errorOf('spentOn')}
              onChange={(value) => change('spentOn', value)}
            />
          </div>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-label-md text-gray-ink">Como dividir</legend>
            <Select
              label="Forma de divisão"
              hideLabel
              options={splitOptions}
              value={values.splitType}
              helperText={splitHelp[values.splitType]}
              onChange={(value) => change('splitType', value as SplitType)}
            />
            <ul
              aria-label="Pessoas da divisão"
              className="flex flex-col divide-y divide-beige-sand"
            >
              {people.map(({ userId, name }) => {
                const share = values.shares[userId]
                return (
                  <li key={userId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1">
                    <Checkbox
                      className="min-w-0 flex-1"
                      label={name}
                      checked={share.included}
                      onChange={(event) => changeShare(userId, { included: event.target.checked })}
                    />
                    {needsValue && share.included && (
                      <div className="w-36 shrink-0">
                        <Input
                          label={`${values.splitType === 'exact' ? 'Valor' : 'Peso'} de ${name}`}
                          hideLabel
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder={values.splitType === 'exact' ? '0,00' : '1'}
                          value={share.value}
                          onChange={(event) => changeShare(userId, { value: event.target.value })}
                        />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            {values.splitType === 'exact' && (
              <p className="tabular text-body-sm text-gray-dim">
                Soma dos valores:{' '}
                {formatCurrencyFromMinor(sumOfAgreedShares(values), values.currency)}
              </p>
            )}
            {errorOf('split') && <Alert variant="error">{errorOf('split')}</Alert>}
          </fieldset>

          {generalError && <Alert variant="error">{generalError}</Alert>}
          <FormActions
            submitLabel="Salvar"
            submitting={save.isPending}
            onCancel={onClose}
            remove={
              expense ? { label: 'Excluir despesa', onClick: () => setConfirming(true) } : undefined
            }
          />
        </form>
      </Modal>
      <ConfirmDialog
        open={confirming}
        title="Excluir a despesa?"
        description={
          <div className="flex flex-col gap-3">
            <p>
              Ela deixa de contar no resumo e no gasto do orçamento. Não dá para desfazer; para
              voltar, será preciso registrar a despesa de novo.
            </p>
            {remove.isError && <Alert variant="error">{getErrorMessage(remove.error)}</Alert>}
          </div>
        }
        loading={remove.isPending}
        onConfirm={() => remove.mutate(expense!.id, { onSuccess: onClose })}
        onCancel={() => {
          setConfirming(false)
          remove.reset()
        }}
      />
    </>
  )
}
