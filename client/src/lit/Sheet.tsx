import { useEffect, useRef, type ReactNode } from 'react'
import { Awning } from './Awning'
import './Sheet.css'

type Props = { open: boolean; label: string; onClose: () => void; children: ReactNode }

/** Slides up under its awning. Stays in the page while closed, so opening it builds nothing. */
export function Sheet({ open, label, onClose, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    panel.current?.focus({ preventScroll: true })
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
        <Awning stripes={13} width={30} height={41} />
        <div className="inside">{children}</div>
      </div>
    </div>
  )
}
