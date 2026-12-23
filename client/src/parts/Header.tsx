import { useEffect, useRef, useState } from 'react'
import { GreekKey, type Owner } from './GreekKey'
import './Header.css'

type Props = {
  of: Owner
  title: string
  /** At the right of the title: the date, or how far along today is. */
  note: string
  /** Said above the title only when there is something to say, such as a lost connection. */
  trouble?: string
}

/** The title over its band. Scrolled away, a thin bar keeps it in view. */
export function Header({ of, title, note, trouble = '' }: Props) {
  const top = useRef<HTMLDivElement>(null)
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
          <h1>{title}</h1>
          <span className="note">{note}</span>
        </div>
        <GreekKey of={of} />
        <p className="trouble" role="status">
          {trouble}
        </p>
      </header>
    </>
  )
}
