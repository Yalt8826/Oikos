import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Owner } from './GreekKey'
import { Icon } from './Icon'
import './ActionButton.css'

/** Longer than a normal tap, shorter than Android's own long press. ActionButton.css times its ring to it. */
const HOLD_MS = 200

type Props = {
  of: Owner
  /** What a tap does. Read out, not shown. */
  label: string
  icon: 'add' | 'tick' | 'play' | 'write' | 'food'
  /** Shown above the button when the icon alone does not say what the tap is for. */
  tag?: ReactNode
  onTap: () => void
  /** Nothing where the places are in view anyway: a slow click must not count as holding. */
  onHold?: (() => void) | undefined
  disabled?: boolean
}

/** The one navigation control: tap does this screen's action, hold opens the switcher. */
export function ActionButton({ of, label, icon, tag, onTap, onHold, disabled = false }: Props) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  const letGo = () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    setHolding(false)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <button
      type="button"
      className={`action-button of-${of}`}
      data-holding={holding}
      aria-label={onHold ? `${label}. Hold to switch screens` : label}
      aria-disabled={disabled}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (event.button !== 0 || !onHold) return
        setHolding(true)
        timer.current = window.setTimeout(() => {
          letGo()
          ignoreTapOnRelease()
          onHold()
        }, HOLD_MS)
      }}
      onPointerUp={letGo}
      onPointerLeave={letGo}
      onPointerCancel={letGo}
      // On the click, not the release: a sheet opened any earlier would receive the click itself.
      onClick={() => !disabled && onTap()}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || !event.shiftKey || !onHold) return
        event.preventDefault()
        onHold()
      }}
    >
      {tag && <span className="tag">{tag}</span>}
      <span className="disc">
        <Icon name={icon} size={28} weight={2.2} />
      </span>
      <svg className="ring" viewBox="0 0 74 74" aria-hidden="true">
        <circle cx="37" cy="37" r="34.5" pathLength="1" />
      </svg>
    </button>
  )
}

/**
 * The sheet opens under the finger while it is still down. Letting go then counts as a tap on
 * whatever the sheet put there, so that one tap is dropped.
 */
function ignoreTapOnRelease() {
  const drop = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  }
  const released = () => {
    window.removeEventListener('pointerup', released, true)
    window.removeEventListener('pointercancel', released, true)
    // The tap, if there is one, follows the release at once.
    window.setTimeout(() => window.removeEventListener('click', drop, true), 60)
  }
  window.addEventListener('click', drop, true)
  window.addEventListener('pointerup', released, true)
  window.addEventListener('pointercancel', released, true)
}
