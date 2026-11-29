import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/authContext'
import { ApiError } from '../services/apiError'
import { listTrips } from '../services/trips'
import { getVisitedCountries, updateUserName } from '../services/users'
import { makeAuthValue, testUser } from '../test/auth'
import { createTestQueryClient } from '../test/query'
import { makePaginatedTrips } from '../test/trips'
import ProfilePage from './ProfilePage'

vi.mock('../services/trips', () => ({ listTrips: vi.fn() }))
vi.mock('../services/users', () => ({ getVisitedCountries: vi.fn(), updateUserName: vi.fn() }))

const totals = { PLANNING: 2, CONFIRMED: 1, COMPLETED: 4 }

function renderPage(auth = makeAuthValue()) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>início</p> },
      { path: '/profile', element: <ProfilePage /> },
    ],
    { initialEntries: ['/profile'] },
  )
  const client = createTestQueryClient()
  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return { router, client, auth }
}

const passport = () => screen.getByRole('region', { name: 'Dados do passaporte' })
const summary = () => screen.getByLabelText('Resumo das suas viagens')
const button = (name: string) => screen.getByRole('button', { name })
const nameField = () => screen.getByLabelText('Nome')

async function editName(value: string) {
  await userEvent.click(button('Editar nome'))
  await userEvent.clear(nameField())
  if (value) await userEvent.type(nameField(), value)
  await userEvent.click(button('Salvar'))
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listTrips).mockImplementation(async ({ status } = {}) =>
    makePaginatedTrips([], { total: totals[status!] }),
  )
  vi.mocked(getVisitedCountries).mockResolvedValue([
    { country: 'Espanha', countryCode: 'ES', tripCount: 1 },
    { country: null, countryCode: 'FR', tripCount: 3 },
  ])
})

describe('passport', () => {
  it('shows the account data with initials instead of a photo', () => {
    renderPage()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Passaporte ViajaJunto' }),
    ).toBeInTheDocument()
    expect(passport()).toHaveTextContent('Gustavo Fidelis')
    expect(passport()).toHaveTextContent('gustavo@exemplo.com')
    expect(passport()).toHaveTextContent('14 mar. 2026')
    expect(within(passport()).getByText('GF')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('counts the trips and the visited countries', async () => {
    renderPage()

    await waitFor(() => expect(summary()).toHaveTextContent('Viagens7'))
    expect(summary()).toHaveTextContent('A caminho3')
    expect(summary()).toHaveTextContent('Concluídas4')
    await waitFor(() => expect(summary()).toHaveTextContent('Países visitados2'))
  })

  it('shows a dash for numbers that could not be loaded', async () => {
    vi.mocked(listTrips).mockRejectedValue(new Error('x'))
    vi.mocked(getVisitedCountries).mockRejectedValue(new Error('x'))
    renderPage()
    await screen.findByRole('alert')

    expect(summary()).toHaveTextContent('Viagens–')
    expect(summary()).toHaveTextContent('Países visitados–')
  })

  it('renders nothing without a user', () => {
    renderPage(makeAuthValue({ status: 'unauthenticated', user: null }))

    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})

describe('stamps', () => {
  it('stamps each visited country, with the number of trips', async () => {
    renderPage()
    const list = await screen.findByRole('list', { name: 'Países visitados' })
    const [spain, france] = within(list).getAllByRole('listitem')

    expect(spain).toHaveTextContent('Espanha1 viagem')
    // Sem o nome no catálogo, vale o código do país.
    expect(france).toHaveTextContent('FR3 viagens')
    expect(spain).toHaveClass('text-white', 'rounded-full')
    expect(france).toHaveClass('text-rose-blush', 'rounded-lg')
    expect(list.parentElement).toHaveClass('bg-red-burgundy')
  })

  it('shows a blank passport without completed trips', async () => {
    vi.mocked(getVisitedCountries).mockResolvedValue([])
    renderPage()

    expect(await screen.findByText('Seu passaporte ainda está em branco')).toBeInTheDocument()
    expect(screen.getByText('Conclua uma viagem para ganhar o primeiro carimbo.')).toBeVisible()
  })

  it('shows loading, then the error with retry', async () => {
    vi.mocked(getVisitedCountries).mockRejectedValueOnce(ApiError.fromResponse(500))
    renderPage()
    expect(screen.getByRole('status')).toHaveTextContent('Carregando carimbos')
    expect(await screen.findByRole('alert')).toHaveTextContent('O servidor está com problemas.')

    await userEvent.click(button('Tentar de novo'))

    expect(await screen.findByRole('list', { name: 'Países visitados' })).toBeInTheDocument()
  })
})

describe('editing the name', () => {
  it('saves the trimmed name and updates the session and the members cache', async () => {
    const updated = { ...testUser, name: 'Gu Fidelis' }
    vi.mocked(updateUserName).mockResolvedValue(updated)
    const { auth, client } = renderPage()

    await editName('  Gu Fidelis  ')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(updateUserName).toHaveBeenCalledWith(testUser.id, 'Gu Fidelis')
    expect(auth.updateUser).toHaveBeenCalledWith(updated)
    expect(client.getQueryData(['user-name', testUser.id])).toBe('Gu Fidelis')
  })

  it.each(['', 'G', 'a'.repeat(121)])('does not save the name "%s"', async (name) => {
    renderPage()

    await editName(name)

    expect(screen.getByText('O nome precisa ter de 2 a 120 caracteres.')).toBeInTheDocument()
    expect(updateUserName).not.toHaveBeenCalled()
  })

  it('just closes when nothing changed, or on cancel', async () => {
    renderPage()
    await userEvent.click(button('Editar nome'))
    await userEvent.click(button('Salvar'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await userEvent.click(button('Editar nome'))
    await userEvent.click(button('Cancelar'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(updateUserName).not.toHaveBeenCalled()
  })

  it.each([
    [422, { message: ['name must be longer than or equal to 2 characters'] }, /pelo menos 2/],
    [500, undefined, /O servidor está com problemas/],
  ])('keeps the window open and explains a %i', async (status, body, message) => {
    vi.mocked(updateUserName).mockRejectedValue(ApiError.fromResponse(status, body))
    renderPage()

    await editName('Outro Nome')

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})

describe('account', () => {
  it('explains what signing out does, then signs out from the home page', async () => {
    const { router, auth } = renderPage()
    expect(screen.getByRole('region', { name: 'Sua conta' })).toHaveTextContent(
      'Sair encerra a sessão em todos os aparelhos.',
    )

    await userEvent.click(button('Sair'))

    expect(auth.signOut).toHaveBeenCalledTimes(1)
    expect(router.state.location.pathname).toBe('/')
  })
})
