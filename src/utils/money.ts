/** Valores em dinheiro digitados nos formulários, no jeito brasileiro de escrever. */

/** `17.000`, `1.250,50` ou `150,5`: ponto separa o milhar e vírgula, os centavos. */
const BRAZILIAN = /^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/
/** `1250.5`: ponto como decimal, com até duas casas. */
const DOT_DECIMAL = /^\d+\.\d{1,2}$/
/** `5,5` ou `5.5`: taxa ou peso, com ponto ou vírgula como decimal e sem separador de milhar. */
const PLAIN_DECIMAL = /^\d+([.,]\d+)?$/

/** O texto vira número; `null` se não for um valor válido. */
export function parseAmount(text: string): number | null {
  const clean = text.trim()
  if (BRAZILIAN.test(clean)) return Number(clean.replace(/\./g, '').replace(',', '.'))
  return DOT_DECIMAL.test(clean) ? Number(clean) : null
}

/** Um valor salvo, de volta ao campo (`1250.5` vira `1250,5`). */
export function amountToText(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value).replace('.', ',')
}

/**
 * Número com até `maxDecimals` casas, como a taxa de câmbio (`5,5`) ou o peso de uma divisão.
 * `null` se não for um número válido ou tiver casas demais.
 */
export function parseDecimal(text: string, maxDecimals: number): number | null {
  const clean = text.trim()
  if (!PLAIN_DECIMAL.test(clean)) return null
  const [, decimals = ''] = clean.split(/[.,]/)
  return decimals.length <= maxDecimals ? Number(clean.replace(',', '.')) : null
}

/** Casas decimais da menor unidade da moeda: 2 para o real e o euro, 0 para o iene. */
export function minorDigits(currency: string): number {
  return (
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  )
}

/** Um valor em reais (ou outra moeda) na menor unidade, como a API de despesas guarda. */
export function toMinorUnits(value: number, currency: string): number {
  return Math.round(Number((value * 10 ** minorDigits(currency)).toFixed(6)))
}

/** O contrário de `toMinorUnits`: `9000` em reais vira `90`. */
export function fromMinorUnits(minor: number, currency: string): number {
  return minor / 10 ** minorDigits(currency)
}

/**
 * Valor digitado já na menor unidade da moeda. `null` se o texto não for um valor ou tiver
 * mais casas do que a moeda tem (centavos em iene, por exemplo).
 */
export function parseMinorUnits(text: string, currency: string): number | null {
  const value = parseAmount(text)
  if (value === null) return null
  const scaled = Number((value * 10 ** minorDigits(currency)).toFixed(6))
  return Number.isInteger(scaled) ? scaled : null
}

/** Um valor na menor unidade, de volta ao campo (`9050` em reais vira `90,5`). */
export function minorToText(minor: number, currency: string): string {
  return amountToText(fromMinorUnits(minor, currency))
}
