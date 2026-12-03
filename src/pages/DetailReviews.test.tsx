import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/authContext'
import { getActivityDetails, listActivities } from '../services/activities'
import { ApiError } from '../services/apiError'
import { getDestinationDetails } from '../services/destinations'
import { createReview, findOwnReview } from '../services/ownReviews'
import { listReviews } from '../services/reviews'
import { makeActivityDetails, makePaginatedActivities, makePublicReview } from '../test/activities'
import { makeAuthValue, testUser } from '../test/auth'
import { makeDestinationDetails } from '../test/destinations'
import { createTestQueryClient } from '../test/query'
import { makeActivityReview, makePaginatedReviews } from '../test/reviews'
import ActivityDetailsPage from './ActivityDetailsPage'
import DestinationDetailsPage from './DestinationDetailsPage'

vi.mock('../services/destinations', () => ({ getDestinationDetails: vi.fn() }))
vi.mock('../services/activities', () => ({ listActivities: vi.fn(), getActivityDetails: vi.fn() }))
vi.mock('../services/reviews', () => ({ listReviews: vi.fn() }))
vi.mock('../services/ownReviews', () => ({
  findOwnReview: vi.fn(),
  createReview: vi.fn(),
  updateReview: vi.fn(),
  deleteReview: vi.fn(),
}))

function renderAt(path: string) {
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <AuthContext.Provider value={makeAuthValue()}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/destinations/:id" element={<DestinationDetailsPage />} />
            <Route path="/activities/:id" element={<ActivityDetailsPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

const mine = {
  id: 'mine',
  userId: testUser.id,
  rating: 5,
  comment: 'Voltaria amanhã.',
  createdAt: '2026-11-28T12:00:00.000Z',
}
const publicMine = makePublicReview({ ...mine, authorName: testUser.name })

async function publish() {
  await userEvent.click(await screen.findByRole('radio', { name: '5 estrelas' }))
  await userEvent.type(screen.getByLabelText('Comentário'), mine.comment)
  vi.mocked(findOwnReview).mockResolvedValue(mine)
  await userEvent.click(screen.getByRole('button', { name: 'Publicar avaliação' }))
}

const list = () => screen.findByRole('list', { name: 'Lista de avaliações' })
const summary = () => screen.getByLabelText(/^Resumo d[ao]/)
const noRating = () => expect(summary()).toHaveTextContent('Nota médiaSem nota')
const rated = () => expect(summary()).toHaveTextContent('Nota média5,0')

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(findOwnReview).mockResolvedValue(null)
  vi.mocked(createReview).mockResolvedValue(mine)
  vi.mocked(listActivities).mockResolvedValue(makePaginatedActivities([]))
})

describe('publishing from a detail page', () => {
  it('shows the new destination review and the updated average', async () => {
    vi.mocked(getDestinationDetails)
      .mockResolvedValueOnce(
        makeDestinationDetails({ averageRating: null, reviewCount: 0, latestReviews: [] }),
      )
      .mockResolvedValue(
        makeDestinationDetails({ averageRating: 5, reviewCount: 1, latestReviews: [publicMine] }),
      )
    renderAt('/destinations/d1')
    await screen.findByRole('heading', { level: 1 })
    noRating()

    await publish()

    expect(await list()).toHaveTextContent('Voltaria amanhã.')
    expect(within(await list()).getByText(testUser.name)).toBeInTheDocument()
    rated()
    expect(getDestinationDetails).toHaveBeenCalledTimes(2)
  })

  it('also reloads the average and the list when the review was made elsewhere', async () => {
    vi.mocked(createReview).mockRejectedValue(ApiError.fromResponse(409))
    vi.mocked(getDestinationDetails)
      .mockResolvedValueOnce(
        makeDestinationDetails({ averageRating: null, reviewCount: 0, latestReviews: [] }),
      )
      .mockResolvedValue(
        makeDestinationDetails({ averageRating: 5, reviewCount: 1, latestReviews: [publicMine] }),
      )
    renderAt('/destinations/d1')
    await publish()

    await userEvent.click(await screen.findByRole('button', { name: 'Ver minha avaliação' }))

    expect(await list()).toHaveTextContent('Voltaria amanhã.')
    rated()
  })

  it('shows the new activity review in the list and the updated average', async () => {
    vi.mocked(getActivityDetails)
      .mockResolvedValueOnce(
        makeActivityDetails({ averageRating: null, reviewCount: 0, latestReviews: [] }),
      )
      .mockResolvedValue(
        makeActivityDetails({ averageRating: 5, reviewCount: 1, latestReviews: [publicMine] }),
      )
    vi.mocked(listReviews)
      .mockResolvedValueOnce(makePaginatedReviews([]))
      .mockResolvedValue(makePaginatedReviews([makeActivityReview({ ...mine, activityId: 'a1' })]))
    renderAt('/activities/a1')
    await screen.findByRole('heading', { level: 1 })
    noRating()

    await publish()

    expect(await list()).toHaveTextContent('Voltaria amanhã.')
    rated()
    expect(listReviews).toHaveBeenCalledTimes(2)
  })
})
