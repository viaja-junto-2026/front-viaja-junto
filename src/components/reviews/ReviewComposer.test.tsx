import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../../auth/authContext'
import { ApiError } from '../../services/apiError'
import {
  createReview,
  deleteReview,
  findOwnReview,
  updateReview,
  type OwnReview,
  type ReviewTarget,
} from '../../services/ownReviews'
import { consumeRedirectTarget } from '../../services/session'
import { makeAuthValue, testUser } from '../../test/auth'
import { createTestQueryClient } from '../../test/query'
import { ReviewComposer } from './ReviewComposer'

vi.mock('../../services/ownReviews', () => ({
  findOwnReview: vi.fn(),
  createReview: vi.fn(),
  updateReview: vi.fn(),
  deleteReview: vi.fn(),
}))

const mine: OwnReview = {
  id: 'r1',
  userId: testUser.id,
  rating: 4,
  comment: 'Valeu muito.',
  createdAt: '2026-11-20T12:00:00.000Z',
}

function renderComposer(
  kind: ReviewTarget['kind'] = 'destination',
  auth: Partial<AuthContextValue> = {},
) {
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <AuthContext.Provider value={makeAuthValue(auth)}>
        <MemoryRouter initialEntries={['/destinations/d1']}>
          <ReviewComposer target={{ kind, id: 'd1' }} />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

const button = (name: string) => screen.getByRole('button', { name })
const click = (name: string) => userEvent.click(button(name))
const star = (name: string) => screen.getByRole('radio', { name })
const comment = () => screen.getByLabelText('Comentário')
const published = () => screen.findByRole('button', { name: 'Publicar avaliação' })
const card = () => screen.findByRole('region', { name: 'Sua avaliação' })

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(findOwnReview).mockResolvedValue(null)
})

describe('ReviewComposer states', () => {
  it('invites a visitor to sign in and come back', async () => {
    renderComposer('destination', { status: 'unauthenticated', user: null })

    const link = screen.getByRole('link', { name: 'Entrar para avaliar' })
    expect(link).toHaveAttribute('href', '/login')
    expect(findOwnReview).not.toHaveBeenCalled()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    await userEvent.click(link)
    expect(consumeRedirectTarget()).toBe('/destinations/d1')
  })

  it('waits for the session', () => {
    renderComposer('destination', { status: 'loading', user: null })

    expect(screen.getByRole('status')).toHaveTextContent('Carregando sua avaliação')
  })

  it('shows a skeleton while looking for my review', () => {
    vi.mocked(findOwnReview).mockReturnValue(new Promise(() => {}))
    renderComposer()

    expect(screen.getByRole('status')).toHaveTextContent('Carregando sua avaliação')
  })

  it('shows the search error with retry', async () => {
    vi.mocked(findOwnReview).mockRejectedValueOnce(ApiError.fromResponse(500))
    renderComposer()
    expect(await screen.findByRole('alert')).toHaveTextContent('O servidor está com problemas.')

    await click('Tentar de novo')

    expect(await published()).toBeInTheDocument()
  })

  it.each([
    ['destination', 'Avalie este destino', 'Só quem concluiu uma viagem'],
    ['activity', 'Avalie esta atividade', 'A sua nota ajuda outros grupos'],
  ] as const)('offers the form for a %s', async (kind, title, hint) => {
    renderComposer(kind)
    await published()

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.getByText(hint, { exact: false })).toBeInTheDocument()
    expect(findOwnReview).toHaveBeenCalledWith({ kind, id: 'd1' }, testUser.id)
  })
})

describe('publishing a review', () => {
  it('requires a rating', async () => {
    renderComposer()
    await published()

    await click('Publicar avaliação')

    expect(screen.getByText('Escolha uma nota.')).toBeInTheDocument()
    expect(createReview).not.toHaveBeenCalled()
  })

  it('limits the comment size and counts the characters', async () => {
    renderComposer()
    await published()
    await userEvent.click(star('5 estrelas'))
    await userEvent.click(comment())
    await userEvent.paste('a'.repeat(2001))
    expect(screen.getByText('Opcional. 2001 de 2000 caracteres.')).toBeInTheDocument()

    await click('Publicar avaliação')

    expect(screen.getByText('O comentário pode ter até 2000 caracteres.')).toBeInTheDocument()
    expect(createReview).not.toHaveBeenCalled()
  })

  it('sends the trimmed comment, then shows my review and says it was published', async () => {
    vi.mocked(createReview).mockResolvedValue(mine)
    renderComposer()
    await published()
    vi.mocked(findOwnReview).mockResolvedValue(mine)

    await userEvent.click(star('4 estrelas'))
    await userEvent.type(comment(), '  Valeu muito.  ')
    await click('Publicar avaliação')

    expect(await screen.findByText('Avaliação publicada.')).toBeInTheDocument()
    expect(createReview).toHaveBeenCalledWith(
      { kind: 'destination', id: 'd1' },
      { rating: 4, comment: 'Valeu muito.' },
    )
    expect(await card()).toHaveTextContent('Valeu muito.')
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('shows the button as loading while sending', async () => {
    vi.mocked(createReview).mockReturnValue(new Promise(() => {}))
    renderComposer('activity')
    await published()
    await userEvent.click(star('2 estrelas'))

    await click('Publicar avaliação')

    expect(button('Publicar avaliação')).toBeDisabled()
  })

  it('explains the 403 of a destination without a completed trip', async () => {
    vi.mocked(createReview).mockRejectedValue(ApiError.fromResponse(403))
    renderComposer()
    await published()
    await userEvent.click(star('5 estrelas'))

    await click('Publicar avaliação')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Você só pode avaliar destinos de viagens concluídas.',
    )
    expect(star('5 estrelas')).toBeChecked()
  })

  it.each([
    ['destination', 'Você já avaliou este destino.'],
    ['activity', 'Você já avaliou esta atividade.'],
  ] as const)('explains the 409 of a %s and offers to see my review', async (kind, message) => {
    vi.mocked(createReview).mockRejectedValue(ApiError.fromResponse(409))
    renderComposer(kind)
    await published()
    await userEvent.click(star('5 estrelas'))
    await click('Publicar avaliação')
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    vi.mocked(findOwnReview).mockResolvedValue(mine)

    await click('Ver minha avaliação')

    expect(await card()).toHaveTextContent('Valeu muito.')
  })

  it('puts a 422 on its field', async () => {
    vi.mocked(createReview).mockRejectedValue(
      ApiError.fromResponse(422, {
        message: ['comment must be shorter than or equal to 2000 characters'],
      }),
    )
    renderComposer()
    await published()
    await userEvent.click(star('5 estrelas'))

    await click('Publicar avaliação')

    expect(
      await screen.findByText('Este campo deve ter no máximo 2000 caracteres.'),
    ).toBeInTheDocument()
    expect(comment()).toHaveAttribute('aria-invalid', 'true')
  })

  it.each([
    [401, 'Sua sessão expirou.'],
    [500, 'O servidor está com problemas.'],
  ])('shows a %i as a general error', async (status, message) => {
    vi.mocked(createReview).mockRejectedValue(ApiError.fromResponse(status))
    renderComposer()
    await published()
    await userEvent.click(star('3 estrelas'))

    await click('Publicar avaliação')

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })
})

describe('my review', () => {
  beforeEach(() => {
    vi.mocked(findOwnReview).mockResolvedValue(mine)
  })

  it('edits it, clearing the comment', async () => {
    vi.mocked(updateReview).mockResolvedValue(mine)
    renderComposer()
    await card()
    await click('Editar')
    expect(star('4 estrelas')).toBeChecked()
    expect(comment()).toHaveValue('Valeu muito.')
    vi.mocked(findOwnReview).mockResolvedValue({ ...mine, rating: 2, comment: null })

    await userEvent.click(star('2 estrelas'))
    await userEvent.clear(comment())
    await click('Salvar alterações')

    expect(await screen.findByText('Avaliação atualizada.')).toBeInTheDocument()
    expect(updateReview).toHaveBeenCalledWith('destination', 'r1', { rating: 2, comment: null })
    expect(createReview).not.toHaveBeenCalled()
    expect(await card()).not.toHaveTextContent('Valeu muito.')
  })

  it('cancels the edit without saving, forgetting an old error', async () => {
    vi.mocked(updateReview).mockRejectedValue(ApiError.fromResponse(500))
    renderComposer()
    await card()
    await click('Editar')
    await click('Salvar alterações')
    await screen.findByRole('alert')

    await click('Cancelar')
    expect(await card()).toBeInTheDocument()
    await click('Editar')

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('deletes only after the confirmation and offers the form again', async () => {
    vi.mocked(deleteReview).mockResolvedValue(undefined)
    renderComposer('activity')
    await card()
    await click('Excluir')
    const confirmation = screen.getByRole('dialog', { name: 'Excluir sua avaliação?' })
    expect(deleteReview).not.toHaveBeenCalled()
    vi.mocked(findOwnReview).mockResolvedValue(null)

    await userEvent.click(within(confirmation).getByRole('button', { name: 'Excluir' }))

    expect(await screen.findByText('Avaliação excluída.')).toBeInTheDocument()
    expect(deleteReview).toHaveBeenCalledWith('activity', 'r1')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await published()).toBeInTheDocument()
    expect(comment()).toHaveValue('')
  })

  it('explains a failed deletion and lets the person give up', async () => {
    vi.mocked(deleteReview).mockRejectedValue(ApiError.fromResponse(403))
    renderComposer()
    await card()
    await click('Excluir')
    const confirmation = screen.getByRole('dialog')
    await userEvent.click(within(confirmation).getByRole('button', { name: 'Excluir' }))
    expect(await within(confirmation).findByRole('alert')).toHaveTextContent(
      'Você não tem permissão',
    )

    await userEvent.click(within(confirmation).getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await card()).toBeInTheDocument()
  })
})
