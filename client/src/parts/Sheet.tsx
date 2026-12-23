import { useEffect, useRef, type ReactNode } from 'react'
import { GreekKey, type Owner } from './GreekKey'
import './Sheet.css'

type Props = {
  open: boolean
  /** Goes up with everything new that is put in, also while it is open. */
  number: number
  label: string
  of: Owner
  onClose: () => void
  children: ReactNode
}

/** Slides up under its band. Stays in the page while closed, so opening it builds nothing. */
export function Sheet({ open, number, label, of, onClose, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    const onKey = (event: KeyboardEvent) => {
      // An open list or a photo over the whole screen closes first, by itself.
      const above = event.target instanceof HTMLOptionElement || document.querySelector('dialog[open]')
      if (event.key === 'Escape' && !above) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (before instanceof HTMLElement) before.focus({ preventScroll: true })
    }
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    // Without preventScroll the browser would jump to the field while the sheet is still below.
    const field = panel.current?.querySelector<HTMLElement>('[data-autofocus]')
    ;(field ?? panel.current)?.focus({ preventScroll: true })
  }, [open, number])

  return (
    <div className="sheet" data-open={open} inert={!open}>
      <div className="scrim" onClick={onClose} />
      <div className={`panel of-${of}`} ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <GreekKey of={of} />
        <div className="inside">{children}</div>
      </div>
    </div>
  )
}
