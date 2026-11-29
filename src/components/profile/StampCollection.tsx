import { PlaneLanding } from 'lucide-react'
import type { VisitedCountry } from '../../services/users'

/** Formato, cor e inclinação se alternam, como carimbos batidos um de cada vez. */
const shapes = ['rounded-full', 'rounded-lg']
const colors = ['text-white', 'text-rose-blush']
const tilts = ['-rotate-6', 'rotate-6', '-rotate-3', 'rotate-3', 'rotate-0']

function describeTrips(count: number): string {
  return count === 1 ? '1 viagem' : `${count} viagens`
}

function Stamp({ country, index }: { country: VisitedCountry; index: number }) {
  const shape = shapes[index % shapes.length]
  // As cores trocam a cada dois, para não acompanharem sempre o mesmo formato.
  const color = colors[Math.floor((index + 1) / 2) % colors.length]

  return (
    <li
      className={`size-32 border-2 border-current p-1.5 sm:size-36 ${shape} ${color} ${tilts[index % 5]}`}
    >
      <span
        className={`flex size-full flex-col items-center justify-center gap-1 border border-dashed border-current px-2 text-center ${shape}`}
      >
        <PlaneLanding aria-hidden="true" size={20} />
        <span className="font-display text-title-md font-normal text-balance">
          {country.country ?? country.countryCode}
        </span>
        <span className="text-label-sm">{describeTrips(country.tripCount)}</span>
      </span>
    </li>
  )
}

/** Os carimbos do passaporte, em um fundo bordô: um para cada país já visitado. */
export function StampCollection({ countries }: { countries: VisitedCountry[] }) {
  return (
    <div className="rounded-xs bg-red-burgundy px-4 py-8 shadow-lg sm:px-8">
      {countries.length === 0 ? (
        <div className="flex flex-col items-center gap-4 text-center text-white">
          <span className="flex size-28 -rotate-6 items-center justify-center rounded-full border-2 border-dashed border-rose-blush text-rose-blush">
            <PlaneLanding aria-hidden="true" size={32} />
          </span>
          <p className="font-display text-headline-sm font-normal">
            Seu passaporte ainda está em branco
          </p>
          <p className="max-w-md text-body-md">
            Conclua uma viagem para ganhar o primeiro carimbo.
          </p>
        </div>
      ) : (
        <ul aria-label="Países visitados" className="flex flex-wrap justify-center gap-4 sm:gap-8">
          {countries.map((country, index) => (
            <Stamp key={country.countryCode ?? country.country} country={country} index={index} />
          ))}
        </ul>
      )}
    </div>
  )
}
