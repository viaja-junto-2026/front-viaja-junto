import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CompassDivider } from './CompassDivider'
import { DisplayTitle } from './DisplayTitle'
import { LocationLine } from './LocationLine'

describe('DisplayTitle', () => {
  it('is a brown serif page heading with the section size by default', () => {
    render(<DisplayTitle>Perfil</DisplayTitle>)

    expect(screen.getByRole('heading', { level: 1, name: 'Perfil' })).toHaveClass(
      'font-display',
      'text-brown-espresso',
      'text-headline-lg',
    )
  })

  it('accepts another heading level and the page size', () => {
    render(
      <DisplayTitle as="h2" size="page">
        Atividades
      </DisplayTitle>,
    )

    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('text-display-hero-mobile')
  })
})

describe('LocationLine', () => {
  it('shows the place with a decorative pin', () => {
    const { container } = render(<LocationLine>Países Baixos</LocationLine>)

    expect(screen.getByText('Países Baixos')).toBeInTheDocument()
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('CompassDivider', () => {
  it('is only decoration', () => {
    const { container } = render(<CompassDivider />)

    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  })
})
