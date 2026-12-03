import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/authContext'
import { AdminPhotoButton } from '../components/catalog/AdminPhotoButton'
import { DiscoverActivities } from '../components/destinations/DiscoverActivities'
import { ApiError } from '../services/apiError'
import { uploadCatalogPhoto } from '../services/catalogPhotos'
import { discoverActivities, type DiscoveredActivities } from '../services/discovery'
import { makeAuthValue, testUser } from '../test/auth'
import { createTestQueryClient } from '../test/query'

vi.mock('../services/catalogPhotos', () => ({ uploadCatalogPhoto: vi.fn() }))
vi.mock('../services/discovery', () => ({ discoverActivities: vi.fn(), DISCOVERY_LIMIT: 20 }))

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

describe('looking for more places', () => {
  const discover = <DiscoverActivities destinationId="d1" />
  const answer = (imported: number, names: string[]): DiscoveredActivities => ({
    imported,
    attribution: 'Powered by Google',
    data: names.map((name, index) => ({ id: `a${index}`, name })) as DiscoveredActivities['data'],
  })

  it('is not offered to a visitor', () => {
    renderWith(discover, makeAuthValue({ status: 'unauthenticated', user: null }))

    expect(screen.queryByRole('region', { name: 'Buscar mais lugares' })).not.toBeInTheDocument()
  })

  it('searches tours and shows what entered the catalog, with the credit', async () => {
    vi.mocked(discoverActivities).mockResolvedValue(answer(2, ['Louvre', 'Orsay']))
    renderWith(discover)

    await userEvent.click(button('Buscar lugares'))

    expect(await screen.findByRole('status')).toHaveTextContent(
      '2 lugares novos entraram no catálogo. A busca devolveu 2 lugares.',
    )
    expect(screen.getByRole('list', { name: 'Lugares encontrados' })).toHaveTextContent('Louvre')
    expect(screen.getByText('Powered by Google')).toBeInTheDocument()
    expect(discoverActivities).toHaveBeenCalledWith('d1', 'TOUR')
  })

  it.each([
    [answer(1, ['Louvre']), '1 lugar novo entrou no catálogo. A busca devolveu 1 lugar.'],
    [answer(0, ['Louvre']), 'Nenhum lugar novo desta vez. A busca devolveu 1 lugar do catálogo.'],
    [answer(0, []), 'Nenhum lugar novo desta vez. A busca devolveu 0 lugares do catálogo.'],
  ])('says what the search did (%#)', async (result, message) => {
    vi.mocked(discoverActivities).mockResolvedValue(result)
    renderWith(discover)

    await userEvent.click(button('Buscar lugares'))

    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  it('searches the chosen type', async () => {
    vi.mocked(discoverActivities).mockResolvedValue(answer(0, []))
    renderWith(discover)

    await userEvent.click(screen.getByRole('combobox', { name: 'Tipo de lugar' }))
    await userEvent.click(screen.getByRole('option', { name: 'Comida' }))
    await userEvent.click(button('Buscar lugares'))

    await waitFor(() => expect(discoverActivities).toHaveBeenCalledWith('d1', 'FOOD'))
  })

  it('explains when the places service is not available', async () => {
    vi.mocked(discoverActivities).mockRejectedValue(ApiError.fromResponse(503))
    renderWith(discover)

    await userEvent.click(button('Buscar lugares'))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
