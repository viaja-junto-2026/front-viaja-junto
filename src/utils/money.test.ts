import { describe, expect, it } from 'vitest'
import { formatPercent } from './format'
import {
  amountToText,
  fromMinorUnits,
  minorDigits,
  minorToText,
  parseAmount,
  parseDecimal,
  parseMinorUnits,
  toMinorUnits,
} from './money'

describe('parseAmount', () => {
  it.each([
    ['150', 150],
    [' 150,50 ', 150.5],
    ['150,5', 150.5],
    ['99.9', 99.9],
    ['1250.50', 1250.5],
    ['17.000', 17000],
    ['1.250', 1250],
    ['1.250,00', 1250],
    ['1.000.000,99', 1000000.99],
    ['0', 0],
  ])('reads "%s"', (text, value) => {
    expect(parseAmount(text)).toBe(value)
  })

  it.each(['', '-3', '10,999', '1.25,0', '1,250.00', '17.00.0', '1e9', 'abc', 'R$ 10'])(
    'rejects "%s"',
    (text) => {
      expect(parseAmount(text)).toBeNull()
    },
  )
})

describe('amountToText', () => {
  it('writes a saved amount back with a comma, and nothing for a missing one', () => {
    expect(amountToText(1250.5)).toBe('1250,5')
    expect(amountToText(0)).toBe('0')
    expect(amountToText(null)).toBe('')
    expect(amountToText(undefined)).toBe('')
  })
})

describe('parseDecimal', () => {
  it.each([
    ['5,5', 8, 5.5],
    ['5.5', 8, 5.5],
    ['0,0067', 8, 0.0067],
    ['3', 6, 3],
    [' 2,25 ', 6, 2.25],
  ])('reads "%s"', (text, decimals, value) => {
    expect(parseDecimal(text, decimals)).toBe(value)
  })

  it.each([
    ['', 8],
    ['-1', 8],
    ['1,2,3', 8],
    ['1.250,5', 8],
    ['abc', 8],
    ['0,123456789', 8],
  ])('rejects "%s"', (text, decimals) => {
    expect(parseDecimal(text, decimals)).toBeNull()
  })
})

describe('minor units', () => {
  it('knows how many decimals each currency has', () => {
    expect(minorDigits('BRL')).toBe(2)
    expect(minorDigits('EUR')).toBe(2)
    expect(minorDigits('JPY')).toBe(0)
  })

  it('converts to and from the smallest unit', () => {
    expect(toMinorUnits(90.5, 'BRL')).toBe(9050)
    expect(toMinorUnits(1.15, 'BRL')).toBe(115)
    expect(toMinorUnits(1250, 'JPY')).toBe(1250)
    expect(fromMinorUnits(9050, 'BRL')).toBe(90.5)
    expect(fromMinorUnits(1250, 'JPY')).toBe(1250)
  })

  it('reads what is typed straight into the smallest unit', () => {
    expect(parseMinorUnits('90,50', 'BRL')).toBe(9050)
    expect(parseMinorUnits('1.250', 'BRL')).toBe(125000)
    expect(parseMinorUnits('9.000', 'JPY')).toBe(9000)
  })

  it('rejects cents where the currency has none, and what is not an amount', () => {
    expect(parseMinorUnits('90,50', 'JPY')).toBeNull()
    expect(parseMinorUnits('abc', 'BRL')).toBeNull()
    expect(parseMinorUnits('', 'BRL')).toBeNull()
  })

  it('writes a saved value back to the field', () => {
    expect(minorToText(9050, 'BRL')).toBe('90,5')
    expect(minorToText(9000, 'BRL')).toBe('90')
    expect(minorToText(1250, 'JPY')).toBe('1250')
  })
})

describe('formatPercent', () => {
  it('keeps the number and the sign together', () => {
    expect(formatPercent(62)).toBe('62\u00a0%')
    expect(formatPercent(1250)).toBe('1.250\u00a0%')
  })
})
