import { NAMES, PLACES, type Place } from '../app'
import { Icon } from '../parts/Icon'
import './Switcher.css'

type Props = {
  /** Nothing on the page of a task. */
  here: Place | undefined
  lines: Record<Place, string>
  onGo: (place: Place) => void
  onClose: () => void
}

export function Switcher({ here, lines, onGo, onClose }: Props) {
  return (
    <nav aria-label="Places">
      <ul className="places">
        {PLACES.map((place) => (
          <li key={place} className={place === 'tasks' || place === 'habits' ? `of-${place}` : 'of-home'}>
            <button type="button" onClick={() => onGo(place)} aria-current={place === here ? 'page' : undefined}>
              <Icon name={place} size={26} />
              <span>
                <span className="name">{NAMES[place]}</span>
                <span className="line">{lines[place]}</span>
              </span>
              {place === here && <small>You are here</small>}
            </button>
          </li>
        ))}
      </ul>
      <div className="bottom">
        <button type="button" className="close" onClick={onClose}>
          Close
        </button>
      </div>
    </nav>
  )
}
