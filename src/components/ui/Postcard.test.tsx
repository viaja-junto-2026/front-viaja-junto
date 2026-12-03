import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Utensils } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'
import { ReviewsLink } from '../reviews/ReviewsLink'
import { Postcard } from './Postcard'

describe('Postcard', () => {
  it('shows the photo with its name and decorates it with a stamp', () => {
    const { container } = render(
      <Postcard src="https://img.test/a.jpg" alt="Café Sol" place="Roma" icon={Utensils} />,
    )

    expect(screen.getByRole('img', { name: 'Café Sol' })).toBeInTheDocument()
    expect(screen.queryByText('Lembrança de')).not.toBeInTheDocument()
    // O selo é enfeite: fica fora da leitura de tela.
    expect(container.querySelector('mask')?.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('draws the illustrated side without a photo, with the place and the postmark', () => {
    render(<Postcard src={null} alt="Café Sol" place="Roma" region="Itália" icon={Utensils} />)

    expect(screen.getByText('Lembrança de').parentElement).toHaveTextContent('Roma')
    expect(screen.getByText('Itália').closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('falls back to the illustration, without a postmark, when the photo fails', () => {
    const { container } = render(
      <Postcard src="https://img.test/x.jpg" alt="Café Sol" place="Roma" icon={Utensils} />,
    )

    fireEvent.error(screen.getByRole('img', { name: 'Café Sol' }))

    expect(screen.getByText('Lembrança de')).toBeInTheDocument()
    expect(container.querySelector('textPath')).toBeNull()
  })
})

describe('ReviewsLink', () => {
  it('scrolls to the reviews section', async () => {
    const scrollIntoView = vi.fn()
    render(
      <>
        <ReviewsLink />
        <section id="reviews" aria-label="Avaliações" />
      </>,
    )
    screen.getByRole('region', { name: 'Avaliações' }).scrollIntoView = scrollIntoView

    await userEvent.click(screen.getByRole('button', { name: 'Ver avaliações' }))

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' })
  })
})
