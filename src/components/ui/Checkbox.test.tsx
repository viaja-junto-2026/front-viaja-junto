import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from './Checkbox'
import { Input } from './Input'

describe('Checkbox', () => {
  it('links the label to the box, so clicking the text toggles it', async () => {
    const onChange = vi.fn()
    render(<Checkbox label="Ana" checked={false} onChange={onChange} />)

    await userEvent.click(screen.getByText('Ana'))

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('checkbox', { name: 'Ana' })).not.toBeChecked()
  })

  it('shows the checked state and can be disabled', () => {
    render(<Checkbox label="Bia" checked onChange={() => {}} disabled />)

    expect(screen.getByRole('checkbox', { name: 'Bia' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Bia' })).toBeDisabled()
  })
})

describe('Input with a hidden label', () => {
  it('keeps the label for screen readers only', () => {
    render(<Input label="Valor de Ana" hideLabel />)

    expect(screen.getByLabelText('Valor de Ana')).toBeInTheDocument()
    expect(screen.getByText('Valor de Ana')).toHaveClass('sr-only')
  })
})
