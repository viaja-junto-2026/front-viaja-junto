/** `1 não lido` ou `3 não lidos`, para o sino, a barra do celular e a tela de avisos. */
export function describeUnread(count: number): string {
  return count === 1 ? '1 não lido' : `${count} não lidos`
}
