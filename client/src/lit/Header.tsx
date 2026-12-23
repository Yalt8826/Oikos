import { useEffect, useRef, useState, type ReactNode } from 'react'
import './Header.css'

type Props = { title: string; line: string; short: string; children?: ReactNode }

/** The sky with the title. Scrolled away, a thin bar keeps the title in view. */
export function Header({ title, line, short, children }: Props) {
  const words = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    if (!words.current) return
    const watching = new IntersectionObserver(([entry]) => setScrolled(entry ? !entry.isIntersecting : false))
    watching.observe(words.current)
    return () => watching.disconnect()
  }, [])

  return (
    <>
      <div className="top-bar" data-shown={scrolled} aria-hidden="true">
        <div>
          <strong>{title}</strong>
          <span>{short}</span>
        </div>
      </div>
      <header className="sky">
        <div className="words" ref={words}>
          <h1>{title}</h1>
          <p role="status">{line}</p>
        </div>
        {children}
      </header>
    </>
  )
}
