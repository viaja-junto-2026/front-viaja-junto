import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth'
import type { User } from '../services/auth'
import { getVisitedCountries, updateUserName } from '../services/users'
import { useApiMutation } from './useApiMutation'

/** Os países das viagens concluídas, para os carimbos do passaporte. */
export function useVisitedCountries() {
  const { user } = useAuth()

  return useQuery({
    queryKey: ['visited-countries', user?.id],
    queryFn: getVisitedCountries,
    // Concluir uma viagem rende um carimbo: confere a cada visita.
    staleTime: 0,
  })
}

/** Muda o nome de quem está logado, na tela inteira. */
export function useUpdateName(onSuccess: () => void) {
  const { user, updateUser } = useAuth()
  const queryClient = useQueryClient()

  return useApiMutation({
    mutationFn: (name: string) => updateUserName(user!.id, name),
    onSuccess: (updated: User) => {
      updateUser(updated)
      // A lista de membros das viagens guarda o nome à parte.
      queryClient.setQueryData(['user-name', updated.id], updated.name)
      onSuccess()
    },
  })
}
