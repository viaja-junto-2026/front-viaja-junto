import { MapPin, Plane, type LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { CompassDivider } from './CompassDivider'

/** Selo postal: bordas picotadas (recortes de verdade, por máscara) e o ícone do lugar. */
function Stamp({ icon: Icon }: { icon: LucideIcon }) {
  const maskId = useId()
  const across = [8, 20, 32, 44, 56]
  const down = [8, 20, 32, 44, 56, 68]

  return (
    <span className="relative block rotate-6 drop-shadow-ticket-rest">
      <svg viewBox="0 0 64 76" className="h-19 w-16">
        <mask id={maskId}>
          <rect width="64" height="76" fill="white" />
          {across.map((x) => (
            <g key={x} fill="black">
              <circle cx={x} cy="0" r="3.5" />
              <circle cx={x} cy="76" r="3.5" />
            </g>
          ))}
          {down.map((y) => (
            <g key={y} fill="black">
              <circle cx="0" cy={y} r="3.5" />
              <circle cx="64" cy={y} r="3.5" />
            </g>
          ))}
        </mask>
        <g mask={`url(#${maskId})`}>
          <rect width="64" height="76" className="fill-white" />
          <rect x="7" y="7" width="50" height="62" className="fill-red-ruby" />
        </g>
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-white">
        <Icon size={28} strokeWidth={1.5} />
      </span>
    </span>
  )
}

/** Carimbo do correio: dois anéis com o nome da região e as ondas que anulam o selo. */
function Postmark({ region }: { region: string }) {
  const pathId = useId()

  return (
    <svg
      viewBox="0 0 140 90"
      className="h-12 w-19 -rotate-6 text-red-burgundy opacity-70 sm:h-18 sm:w-28"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="45" cy="45" r="42" />
        <circle cx="45" cy="45" r="27" />
        {[32, 45, 58].map((y) => (
          <path key={y} d={`M90 ${y}q8 -7 16 0t16 0t16 0`} />
        ))}
      </g>
      <path id={pathId} d="M11 45a34 34 0 1 1 68 0a34 34 0 1 1 -68 0" fill="none" />
      <text className="fill-current text-label-sm uppercase">
        <textPath href={`#${pathId}`} startOffset="25%" textAnchor="middle">
          {region}
        </textPath>
      </text>
      <MapPin x={34} y={34} width={22} height={22} strokeWidth={1.5} />
    </svg>
  )
}

/** Desenho do verso ilustrado, usado quando o lugar não tem foto. */
function Illustration({ place, region }: { place: string; region?: string | null }) {
  return (
    <div className="relative flex size-full flex-col items-center justify-center gap-2 bg-beige-sand px-6 text-center">
      {region && (
        <span className="absolute top-2 left-2 sm:top-3 sm:left-3">
          <Postmark region={region} />
        </span>
      )}
      <span className="mt-3 text-body-md text-brown-espresso">Lembrança de</span>
      <span className="font-display text-display-hero-mobile font-normal text-balance text-red-burgundy">
        {place}
      </span>
      {/* No celular o postal é baixo: sem o filete, um nome em duas linhas não encosta na rota. */}
      <span className="hidden sm:block">
        <CompassDivider />
      </span>
      <svg
        viewBox="0 0 400 60"
        className="absolute inset-x-4 bottom-1 h-8 w-11/12 text-red-ruby sm:bottom-2 sm:h-12"
      >
        <path
          d="M28 42C90 66 130 8 196 28C240 42 214 66 196 48C180 28 270 6 360 24"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="4 8"
          className="stroke-red-ruby"
        />
        <MapPin x={4} y={22} width={22} height={22} strokeWidth={1.5} />
        <Plane x={366} y={6} width={26} height={26} strokeWidth={1.5} />
      </svg>
    </div>
  )
}

type PostcardProps = {
  /** Foto do lugar; sem ela (ou se falhar) o cartão-postal vem ilustrado. */
  src: string | null
  alt: string
  /** Nome em destaque no cartão ilustrado, como a cidade. */
  place: string
  /** Região do carimbo, como o país. */
  region?: string | null
  /** Ícone do selo: o tipo ou a categoria do lugar. */
  icon: LucideIcon
}

/**
 * Cartão-postal das páginas de destino e atividade: moldura branca levemente inclinada,
 * com um selo no canto. O selo, o carimbo e o desenho são enfeite: o nome, a região e o
 * tipo já aparecem em texto na página.
 */
export function Postcard({ src, alt, place, region, icon }: PostcardProps) {
  const [failed, setFailed] = useState(false)

  return (
    <figure className="relative mx-auto w-full max-w-lg rounded-xs border border-beige-sand bg-white p-3 shadow-xl sm:rotate-2">
      <div className="aspect-3/2 w-full overflow-hidden sm:aspect-4/3">
        {src && !failed ? (
          <img
            src={src}
            alt={alt}
            onError={() => setFailed(true)}
            className="size-full object-cover"
          />
        ) : (
          <div aria-hidden="true" className="size-full">
            <Illustration place={place} region={region} />
          </div>
        )}
      </div>
      <span aria-hidden="true" className="absolute -top-4 -right-2">
        <Stamp icon={icon} />
      </span>
    </figure>
  )
}
