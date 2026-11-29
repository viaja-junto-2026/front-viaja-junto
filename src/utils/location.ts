/**
 * Junta endereço, cidade e país sem repetir pedaços. No catálogo, o endereço costuma
 * repetir o nome do lugar e a cidade ("Café Sol, Roma" + "Roma").
 */
export function formatPlaceLocation(name: string, parts: Array<string | null | undefined>): string {
  const seen = new Set([name.trim().toLocaleLowerCase('pt-BR')])

  return parts
    .flatMap((part) => part?.split(',') ?? [])
    .map((piece) => piece.trim())
    .filter((piece) => {
      const key = piece.toLocaleLowerCase('pt-BR')
      if (!piece || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .join(', ')
}
