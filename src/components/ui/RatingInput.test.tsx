import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { RatingInput } from './RatingInput'

function Controlled({ onChange }: { onChange: (value: number) => void }) {
  const [value, setValue] = useState<number | null>(null)
  return (
    <RatingInput
      label="Sua nota"
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange(next)
      }}
    />
  )
}

const star = (name: string) => screen.getByRole('radio', { name })

describe('RatingInput', () => {
  it('is a group of five named options, none chosen at first', () => {
    render(<Controlled onChange={() => {}} />)

    expect(screen.getByRole('group', { name: 'Sua nota' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(5)
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument()
    expect(star('1 estrela')).toBeInTheDocument()
    expect(screen.getByText('Toque em uma estrela')).toBeInTheDocument()
  })

  it('chooses by clicking a star', async () => {
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)

    await userEvent.click(star('4 estrelas'))

    expect(onChange).toHaveBeenCalledWith(4)
    expect(star('4 estrelas')).toBeChecked()
    await userEvent.unhover(star('4 estrelas').parentElement!)
    expect(screen.getByText('Muito bom')).toBeInTheDocument()
  })

  it('works with the keyboard', async () => {
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)

    await userEvent.tab()
    expect(star('1 estrela')).toHaveFocus()
    await userEvent.keyboard(' ')
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')

    expect(star('3 estrelas')).toBeChecked()
    expect(star('3 estrelas')).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(onChange).toHaveBeenLastCalledWith(2)
  })

  it('previews the rating under the mouse without choosing it', async () => {
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)

    await userEvent.hover(star('5 estrelas').parentElement!)

    expect(screen.getByText('Excelente')).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('describes the group with the error', () => {
    render(<RatingInput label="Sua nota" value={null} onChange={() => {}} error="Escolha." />)

    expect(screen.getByRole('group')).toHaveAccessibleDescription('Escolha.')
    expect(star('1 estrela')).toHaveAttribute('aria-invalid', 'true')
  })
})
