import { LogIn } from 'lucide-react'
import { useLocation } from 'react-router'
import { paths } from '../../routes/paths'
import { saveRedirectTarget } from '../../services/session'
import { ButtonLink } from '../ui/ButtonLink'
import { Card, CardTitle } from '../ui/Card'

/** Convite para quem não entrou. Depois do login, a pessoa volta para esta página. */
export function SignInToReview() {
  const location = useLocation()

  return (
    <Card as="section" aria-label="Entrar para avaliar" className="flex flex-col items-start gap-3">
      <CardTitle>Já esteve aqui?</CardTitle>
      <p className="text-body-md text-gray-dim">
        Entre com a sua conta para dar uma nota e contar como foi.
      </p>
      <ButtonLink
        to={paths.login}
        state={{ from: location }}
        variant="solid"
        leftIcon={<LogIn aria-hidden="true" size={20} />}
        onClick={() => saveRedirectTarget(location.pathname + location.search + location.hash)}
      >
        Entrar para avaliar
      </ButtonLink>
    </Card>
  )
}
