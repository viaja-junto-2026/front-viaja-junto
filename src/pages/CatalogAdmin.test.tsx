import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/authContext'
import { AdminPhotoButton } from '../components/catalog/AdminPhotoButton'
import { ApiError } from '../services/apiError'
import { uploadCatalogPhoto } from '../services/catalogPhotos'
import { makeAuthValue, testUser } from '../test/auth'
import { createTestQueryClient } from '../test/query'

vi.mock('../services/catalogPhotos', () => ({ uploadCatalogPhoto: vi.fn() }))

const admin = { ...testUser, role: 'ADMIN' as const }

function renderWith(ui: React.ReactNode, auth = makeAuthValue()) {
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>
    </QueryClientProvider>,
  )
}

const button = (name: string) => screen.getByRole('button', { name })
const image = (type = 'image/jpeg', size = 3) => new File([new Uint8Array(size)], 'a.jpg', { type })

beforeEach(() => vi.resetAllMocks())

describe('changing a catalog photo', () => {
  const photoButton = <AdminPhotoButton kind="destination" id="d1" name="Paris" />

  async function open() {
    renderWith(photoButton, makeAuthValue({ user: admin }))
    await userEvent.click(button('Trocar foto'))
    return screen.getByRole('dialog', { name: 'Trocar a foto de Paris' })
  }

  it('is only offered to an administrator', () => {
    renderWith(photoButton)

    expect(screen.queryByRole('button', { name: 'Trocar foto' })).not.toBeInTheDocument()
  })

  it('sends the chosen image and closes', async () => {
    vi.mocked(uploadCatalogPhoto).mockResolvedValue(undefined)
    const modal = await open()
    const file = image()

    await userEvent.upload(within(modal).getByLabelText('Imagem'), file)
    await userEvent.click(within(modal).getByRole('button', { name: 'Enviar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(uploadCatalogPhoto).toHaveBeenCalledWith('destination', 'd1', file)
  })

  it.each([
    [null, 'Escolha uma imagem.'],
    [image('image/gif'), 'Use uma imagem JPEG, PNG ou WebP.'],
    [image('image/png', 5 * 1024 * 1024 + 1), 'A imagem precisa ter no máximo 5 MB.'],
  ])('refuses what the API would not accept (%#)', async (file, message) => {
    const modal = await open()
    const user = userEvent.setup({ applyAccept: false })

    if (file) await user.upload(within(modal).getByLabelText('Imagem'), file)
    await user.click(within(modal).getByRole('button', { name: 'Enviar' }))

    expect(await within(modal).findByText(message)).toBeInTheDocument()
    expect(uploadCatalogPhoto).not.toHaveBeenCalled()
  })

  it('shows why the API refused', async () => {
    vi.mocked(uploadCatalogPhoto).mockRejectedValue(ApiError.fromResponse(403))
    const modal = await open()

    await userEvent.upload(within(modal).getByLabelText('Imagem'), image())
    await userEvent.click(within(modal).getByRole('button', { name: 'Enviar' }))

    expect(await within(modal).findByRole('alert')).toHaveTextContent('Você não tem permissão')
  })
})
