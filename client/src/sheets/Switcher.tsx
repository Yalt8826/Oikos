import { NAMES, PLACES, type Place } from '../app'
import { Icon } from '../parts/Icon'
import './Switcher.css'

type Props = {
  /** Nothing on the page of a task. */
  here: Place | undefined
  lines: Record<Place, string>
  onGo: (place: Place) => void
  onCapture: () => void
  onClose: () => void
}

export function Switcher({ here, lines, onGo, onCapture, onClose }: Props) {
  return (
    <nav aria-label="Places">
      <button type="button" className="capture" onClick={onCapture}>
        Capture anything
      </button>
      <ul className="places">
        {PLACES.map((place) => (
          <li key={place} className={place === 'today' || place === 'settings' ? 'of-home' : `of-${place}`}>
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
