import { useState } from 'react'
import { PLACES, store, type Place } from '../app'
import './Switcher.css'

type Props = {
  here: Place
  lines: Record<Place, string>
  /** Changes that signing out would lose. */
  unsaved: number
  onGo: (place: Place) => void
  onClose: () => void
}

const NAMES: Record<Place, string> = { today: 'Today', habits: 'Habits' }

export function Switcher({ here, lines, unsaved, onGo, onClose }: Props) {
  const [warned, setWarned] = useState(false)
  const signOut = () => {
    if (unsaved > 0 && !warned) return setWarned(true)
    onClose()
    void store.signOut()
  }
  return (
    <nav aria-label="Places">
      <ul className="places">
        {PLACES.map((place) => (
          <li key={place}>
            <button type="button" onClick={() => onGo(place)} aria-current={place === here ? 'page' : undefined}>
              <span>{NAMES[place]}</span>
              <small>{place === here ? 'You are here' : lines[place]}</small>
            </button>
          </li>
        ))}
      </ul>
      {warned && (
        <p className="hint" role="alert">
          {unsaved === 1 ? '1 thing has' : `${unsaved} things have`} not been saved yet and would be lost.
        </p>
      )}
      <div className="bottom">
        <button type="button" className="sign-out" onClick={signOut}>
          {warned ? 'Sign out anyway' : 'Sign out'}
        </button>
        <button type="button" className="close" onClick={onClose}>
          Close
        </button>
      </div>
    </nav>
  )
}
