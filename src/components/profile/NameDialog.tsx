import type { FormEvent } from 'react'
import { useFormFields } from '../../hooks/useFormFields'
import { useUpdateName } from '../../hooks/useProfile'
import { Alert } from '../ui/Alert'
import { FormActions } from '../ui/FormActions'
import { Input } from '../ui/Input'
import { Modal } from '../ui/Modal'

/** Os limites da API para o nome. */
const MIN = 2
const MAX = 120

type NameDialogProps = {
  currentName: string
  onClose: () => void
}

/** Janela para mudar o nome que o grupo vê. */
export function NameDialog({ currentName, onClose }: NameDialogProps) {
  const update = useUpdateName(onClose)
  const { values, formRef, generalError, errorOf, change, check } = useFormFields({
    initialValues: { name: currentName },
    error: update.error,
    fields: ['name'] as const,
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = values.name.trim()
    const valid = check({
      name:
        name.length < MIN || name.length > MAX
          ? `O nome precisa ter de ${MIN} a ${MAX} caracteres.`
          : undefined,
    })
    if (!valid) return
    if (name === currentName) onClose()
    else update.mutate(name)
  }

  return (
    <Modal open onClose={onClose} title="Editar nome">
      <form
        ref={formRef}
        noValidate
        aria-label="Seu nome"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        <Input
          label="Nome"
          autoComplete="name"
          helperText="É o nome que o grupo vê nas viagens e nas avaliações."
          value={values.name}
          error={errorOf('name')}
          onChange={(event) => change('name', event.target.value)}
        />
        {generalError && <Alert variant="error">{generalError}</Alert>}
        <FormActions submitLabel="Salvar" submitting={update.isPending} onCancel={onClose} />
      </form>
    </Modal>
  )
}
