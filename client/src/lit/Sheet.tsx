import { useEffect, useRef, type ReactNode } from 'react'
import { Awning } from './Awning'
import './Sheet.css'

type Props = {
  open: boolean
  label: string
  onClose: () => void
  /** Stands on the awning. */
  above?: ReactNode
  children: ReactNode
}

/** Slides up under its awning. Stays in the page while closed, so opening it builds nothing. */
export function Sheet({ open, label, onClose, above, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    // Without preventScroll the browser would jump to the field while the sheet is still below.
    const field = panel.current?.querySelector<HTMLElement>('[data-autofocus]')
    ;(field ?? panel.current)?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (before instanceof HTMLElement) before.focus({ preventScroll: true })
    }
  }, [open, onClose])

  return (
    <div className="sheet" data-open={open} inert={!open}>
      <div className="scrim" onClick={onClose} />
      <div className="panel" ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        {above && <div className="above">{above}</div>}
        <Awning stripes={13} width={30} height={41} />
        <div className="inside">{children}</div>
      </div>
    </div>
  )
}
