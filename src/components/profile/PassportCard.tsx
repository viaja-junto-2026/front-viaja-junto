import { Compass, Pencil } from 'lucide-react'
import type { User } from '../../services/auth'
import { formatDate } from '../../utils/format'
import { getInitials } from '../../utils/getInitials'
import { IconButton } from '../ui/IconButton'

/** Um dado da página de identificação. */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-label-sm text-gray-dim">{label}</dt>
      <dd className="text-body-md break-words text-gray-ink">{children}</dd>
    </div>
  )
}

type PassportCardProps = {
  user: User
  onEditName: () => void
}

/**
 * Página de identificação do passaporte: as iniciais no lugar da foto 3x4 (a API não
 * guarda foto) e os dados da conta.
 */
export function PassportCard({ user, onEditName }: PassportCardProps) {
  return (
    <section
      aria-label="Dados do passaporte"
      className="overflow-hidden rounded-xs border border-beige-sand bg-white shadow-lg"
    >
      <div className="flex items-center justify-between gap-3 bg-brown-espresso px-5 py-3 text-white">
        <h1 className="font-display text-headline-sm font-normal">Passaporte ViajaJunto</h1>
        <Compass aria-hidden="true" size={24} className="shrink-0 text-rose-vintage" />
      </div>

      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start">
        <span
          aria-hidden="true"
          className="flex h-32 w-24 shrink-0 items-center justify-center self-center rounded-xs bg-red-ruby font-display text-display-hero-mobile text-white sm:self-start"
        >
          {getInitials(user.name)}
        </span>

        <dl className="flex min-w-0 flex-1 flex-col gap-3">
          <Field label="Nome">
            <span className="flex items-center justify-between gap-2">
              <span className="min-w-0 text-label-lg text-brown-espresso">{user.name}</span>
              <IconButton label="Editar nome" onClick={onEditName}>
                <Pencil aria-hidden="true" size={20} />
              </IconButton>
            </span>
          </Field>
          <Field label="E-mail da conta Google">{user.email}</Field>
          <Field label="Viajante desde">{formatDate(user.createdAt)}</Field>
        </dl>
      </div>
    </section>
  )
}
