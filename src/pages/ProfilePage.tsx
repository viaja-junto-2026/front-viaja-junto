import { CircleCheck, Earth, LogOut, Plane, PlaneTakeoff } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { ErrorState } from '../components/feedback/ErrorState'
import { LoadingSkeleton } from '../components/feedback/LoadingSkeleton'
import { Container } from '../components/layout/Container'
import { NameDialog } from '../components/profile/NameDialog'
import { PassportCard } from '../components/profile/PassportCard'
import { StampCollection } from '../components/profile/StampCollection'
import { BandOverlap } from '../components/ui/BandOverlap'
import { Button } from '../components/ui/Button'
import { Card, CardTitle } from '../components/ui/Card'
import { DisplayTitle } from '../components/ui/DisplayTitle'
import { FilterPanel } from '../components/ui/FilterPanel'
import { StatPanel } from '../components/ui/StatPanel'
import { useVisitedCountries } from '../hooks/useProfile'
import { useTripCounts } from '../hooks/useTripCounts'
import { paths } from '../routes/paths'
import { getErrorMessage } from '../utils/errorMessages'

/**
 * Perfil (`/profile`) em forma de passaporte: identificação, números das viagens, um
 * carimbo por país visitado e a saída da conta.
 */
export default function ProfilePage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const counts = useTripCounts()
  const countries = useVisitedCountries()
  const [editing, setEditing] = useState(false)

  async function handleSignOut() {
    // Navega antes de limpar a sessão: do contrário a guarda de rotas veria o visitante
    // em /profile e o mandaria para o login (guardando /profile como destino de retorno).
    navigate(paths.home)
    await signOut()
  }

  if (!user) return null

  // Enquanto não chega (ou se falhar), o número fica com um traço.
  const trips = counts.data

  return (
    <>
      <div className="bg-white">
        <Container className="py-8 sm:py-12">
          <div className="mx-auto max-w-xl">
            <PassportCard user={user} onEditName={() => setEditing(true)} />
          </div>
        </Container>
      </div>

      <BandOverlap>
        <FilterPanel>
          <StatPanel
            label="Resumo das suas viagens"
            stats={[
              { label: 'Viagens', value: trips ? trips.total : '–', icon: Plane },
              {
                label: 'A caminho',
                value: trips ? trips.PLANNING + trips.CONFIRMED : '–',
                icon: PlaneTakeoff,
              },
              { label: 'Concluídas', value: trips ? trips.COMPLETED : '–', icon: CircleCheck },
              {
                label: 'Países visitados',
                value: countries.data ? countries.data.length : '–',
                icon: Earth,
              },
            ]}
          />
        </FilterPanel>
      </BandOverlap>

      <Container className="flex flex-col gap-10 py-10 sm:py-12">
        <section aria-label="Carimbos" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <DisplayTitle as="h2">Meus carimbos</DisplayTitle>
            <p className="text-body-md text-gray-dim">
              Um carimbo para cada país das viagens concluídas.
            </p>
          </div>
          {countries.isError ? (
            <ErrorState
              message={getErrorMessage(countries.error)}
              onRetry={() => void countries.refetch()}
            />
          ) : countries.data ? (
            <StampCollection countries={countries.data} />
          ) : (
            <LoadingSkeleton variant="card" count={1} label="Carregando carimbos" />
          )}
        </section>

        <Card
          as="section"
          aria-label="Sua conta"
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-col gap-1">
            <CardTitle>Sua conta</CardTitle>
            <p className="text-body-md text-gray-dim">
              Sair encerra a sessão em todos os aparelhos.
            </p>
          </div>
          <Button
            variant="outline"
            leftIcon={<LogOut aria-hidden="true" size={20} />}
            onClick={() => void handleSignOut()}
          >
            Sair
          </Button>
        </Card>
      </Container>

      {editing && <NameDialog currentName={user.name} onClose={() => setEditing(false)} />}
    </>
  )
}
