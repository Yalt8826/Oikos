import { NAMES, PLACES, type Place } from '../app'
import { Icon } from './Icon'
import './Places.css'

type Props = {
  /** The place that is open, or the one that the open page belongs to. */
  here: Place
  /** Whether that place itself is open. */
  exact: boolean
  onGo: (place: Place) => void
}

/** The way around on a PC, where holding a button down is awkward. */
export function Places({ here, exact, onGo }: Props) {
  return (
    <nav className="places-bar" aria-label="Places">
      {PLACES.map((place) => (
        <button
          key={place}
          type="button"
          className={place === 'today' || place === 'settings' ? 'of-home' : `of-${place}`}
          aria-current={place !== here ? undefined : exact ? 'page' : 'true'}
          onClick={() => onGo(place)}
        >
          {place !== 'settings' && <Icon name={place} />}
          {NAMES[place]}
        </button>
      ))}
    </nav>
  )
}
