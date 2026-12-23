import { useEffect, useRef, useState } from 'react'
import { Awning } from './Awning'
import './Kiosk.css'

const HOLD_MS = 350

type Props = { label: string; onTap: () => void; onHold: () => void; disabled?: boolean }

/** The one navigation control: tap does this screen's action, hold opens the switcher. */
export function Kiosk({ label, onTap, onHold, disabled = false }: Props) {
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
      <span className="counter">
        <span className="fill" />
        <span className="label" data-long={label.length > 14}>
          <span>{label}</span>
        </span>
      </span>
      <Awning stripes={8} width={19} height={30} />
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
