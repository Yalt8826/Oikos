import { useEffect, useRef, useState } from 'react'
import './Kiosk.css'

/** Longer than a normal tap, shorter than Android's own long press. Kiosk.css times its colour to it. */
const HOLD_MS = 200

type Props = {
  /** What a tap does. Read out, not shown. */
  label: string
  icon: 'add' | 'tick'
  /** Shown above the button when the icon alone does not say what the tap is for. */
  tag?: string | undefined
  onTap: () => void
  onHold: () => void
  disabled?: boolean
}

const ICONS = { add: 'M32 18v28M18 32h28', tick: 'M19 33l9 9 17-19' }

/** The one navigation control: tap does this screen's action, hold opens the switcher. */
export function Kiosk({ label, icon, tag, onTap, onHold, disabled = false }: Props) {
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
      className="kiosk"
      data-holding={holding}
      aria-label={`${label}. Hold to switch screens`}
      aria-disabled={disabled}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (event.button !== 0) return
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
        if (event.key !== 'Enter' || !event.shiftKey) return
        event.preventDefault()
        onHold()
      }}
    >
      {tag && <span className="tag">{tag}</span>}
      <span className="window">
        <span className="fill" />
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path d={ICONS[icon]} />
        </svg>
      </span>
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
