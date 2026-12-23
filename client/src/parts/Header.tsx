import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { GreekKey, type Owner } from './GreekKey'
import { Icon } from './Icon'
import './Header.css'

type Props = {
  of: Owner
  title: string
  /** At the right of the title: the date, or how far along today is. */
  note?: string
  /** Instead of the note: a button. */
  action?: ReactNode
  /** For a page that was opened from another one. */
  onBack?: () => void
  backTo?: string
  /** Said above the title only when there is something to say, such as a lost connection. */
  trouble?: string
}

/** What stands at the top right of every page: the places, where there is room for them. */
export const TopRight = createContext<ReactNode>(null)

/** The title over its band. Scrolled away, a thin bar keeps it in view. */
export function Header({ of, title, note = '', action, onBack, backTo = 'Today', trouble = '' }: Props) {
  const top = useRef<HTMLDivElement>(null)
  const topRight = useContext(TopRight)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    if (!top.current) return
    const watching = new IntersectionObserver(([entry]) => setScrolled(entry ? !entry.isIntersecting : false))
    watching.observe(top.current)
    return () => watching.disconnect()
  }, [])

  return (
    <>
      <div className="top-bar" data-shown={scrolled} aria-hidden="true">
        <div>
          <strong>{title}</strong>
          <span>{trouble ? 'No connection' : note}</span>
        </div>
      </div>
      <header className="header">
        <div className="top" ref={top}>
          {onBack && (
            <button type="button" className="back" aria-label={`Back to ${backTo}`} onClick={onBack}>
              <Icon name="back" size={26} />
            </button>
          )}
          <h1>{title}</h1>
          {action ?? <span className="note">{note}</span>}
          {topRight}
        </div>
        <GreekKey of={of} />
        <p className="trouble" role="status">
          {trouble}
        </p>
      </header>
    </>
  )
}
