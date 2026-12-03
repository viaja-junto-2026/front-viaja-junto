import { describe, expect, it } from 'vitest'
import { formatPlaceLocation } from './location'

describe('formatPlaceLocation', () => {
  it('drops the place name and the repeated city', () => {
    expect(
      formatPlaceLocation('Cozinha Velha – Amsterdã', [
        'Cozinha Velha – Amsterdã, Amsterdã',
        'Amsterdã',
        'Países Baixos',
      ]),
    ).toBe('Amsterdã, Países Baixos')
  })

  it('keeps a real address as it is', () => {
    expect(
      formatPlaceLocation('Museu do Louvre', ['Rue de Rivoli, 75001', 'Paris', 'França']),
    ).toBe('Rue de Rivoli, 75001, Paris, França')
  })

  it('ignores case, blanks and missing parts', () => {
    expect(formatPlaceLocation('Louvre', [' louvre ', 'PARIS', 'Paris, ', null, undefined])).toBe(
      'PARIS',
    )
    expect(formatPlaceLocation('Louvre', [null])).toBe('')
  })
})
