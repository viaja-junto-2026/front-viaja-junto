import type { ReactNode } from 'react'
import { Container } from '../layout/Container'
import { BackLink } from './BackLink'
import { BandOverlap } from './BandOverlap'
import { FilterPanel } from './FilterPanel'

type DetailHeroProps = {
  back: { to: string; label: string }
  /** O cartão-postal do item, ao lado do texto. */
  media: ReactNode
  /** Texto do cabeçalho: título, localização, descrição e ações. */
  children: ReactNode
  /** Os números do item, na caixa marrom que atravessa o fim do topo. */
  facts?: ReactNode
}

/** Topo branco das páginas de detalhe: texto à esquerda e cartão-postal à direita. */
export function DetailHero({ back, media, children, facts }: DetailHeroProps) {
  return (
    <>
      <article className="bg-white">
        <Container className="flex flex-col gap-6 py-8 lg:py-12">
          <BackLink to={back.to}>{back.label}</BackLink>
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="lg:order-last lg:col-span-5">{media}</div>
            <div className="flex flex-col gap-4 lg:col-span-7">{children}</div>
          </div>
        </Container>
      </article>
      {facts && (
        <BandOverlap>
          <FilterPanel>{facts}</FilterPanel>
        </BandOverlap>
      )}
    </>
  )
}
