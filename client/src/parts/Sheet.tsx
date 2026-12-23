import { useEffect, useRef, type ReactNode } from 'react'
import { GreekKey, type Owner } from './GreekKey'
import './Sheet.css'

type Props = {
  open: boolean
  label: string
  of: Owner
  onClose: () => void
  children: ReactNode
}

/** Slides up under its band. Stays in the page while closed, so opening it builds nothing. */
export function Sheet({ open, label, of, onClose, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    // Without preventScroll the browser would jump to the field while the sheet is still below.
    const field = panel.current?.querySelector<HTMLElement>('[data-autofocus]')
    ;(field ?? panel.current)?.focus({ preventScroll: true })
    // On a row of an open list, Esc closes that list.
    const onKey = (event: KeyboardEvent) =>
      event.key === 'Escape' && !(event.target instanceof HTMLOptionElement) && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (before instanceof HTMLElement) before.focus({ preventScroll: true })
    }
  }, [open, onClose])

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
