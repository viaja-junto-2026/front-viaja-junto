import { ImageUp } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/useAuth'
import { useApiMutation } from '../../hooks/useApiMutation'
import { uploadCatalogPhoto, type CatalogKind } from '../../services/catalogPhotos'
import { getErrorMessage } from '../../utils/errorMessages'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { FileInput } from '../ui/FileInput'
import { FormActions } from '../ui/FormActions'
import { Modal } from '../ui/Modal'

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
/** O limite da API para cada foto. */
const MAX_BYTES = 5 * 1024 * 1024

function checkPhoto(file: File | null): string | undefined {
  if (!file) return 'Escolha uma imagem.'
  if (!ACCEPTED.includes(file.type)) return 'Use uma imagem JPEG, PNG ou WebP.'
  if (file.size > MAX_BYTES) return 'A imagem precisa ter no máximo 5 MB.'
  return undefined
}

type PhotoDialogProps = {
  kind: CatalogKind
  id: string
  name: string
  onClose: () => void
}

function PhotoDialog({ kind, id, name, onClose }: PhotoDialogProps) {
  const [file, setFile] = useState<File | null>(null)
  const [problem, setProblem] = useState<string>()
  // A foto aparece em muitos lugares (listas, home, roteiro): tudo é buscado de novo.
  const upload = useApiMutation({
    mutationFn: (chosen: File) => uploadCatalogPhoto(kind, id, chosen),
    invalidateKeys: [[]],
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const error = checkPhoto(file)
    setProblem(error)
    if (!error) upload.mutate(file!, { onSuccess: onClose })
  }

  return (
    <Modal open onClose={onClose} title={`Trocar a foto de ${name}`}>
      <form
        noValidate
        aria-label="Nova foto"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        <FileInput
          label="Imagem"
          accept={ACCEPTED.join(',')}
          helperText="JPEG, PNG ou WebP, até 5 MB. Substitui a foto atual."
          error={problem}
          onChange={(chosen) => {
            setFile(chosen)
            setProblem(undefined)
          }}
        />
        {upload.isError && <Alert variant="error">{getErrorMessage(upload.error)}</Alert>}
        <FormActions submitLabel="Enviar" submitting={upload.isPending} onCancel={onClose} />
      </form>
    </Modal>
  )
}

type AdminPhotoButtonProps = {
  kind: CatalogKind
  id: string
  /** Nome do destino ou da atividade, para o título da janela. */
  name: string
}

/** "Trocar foto" nas páginas do catálogo. Só aparece para administradores. */
export function AdminPhotoButton({ kind, id, name }: AdminPhotoButtonProps) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)

  if (user?.role !== 'ADMIN') return null

  return (
    <>
      <Button
        variant="outline"
        leftIcon={<ImageUp aria-hidden="true" size={16} />}
        onClick={() => setOpen(true)}
      >
        Trocar foto
      </Button>
      {open && <PhotoDialog kind={kind} id={id} name={name} onClose={() => setOpen(false)} />}
    </>
  )
}
