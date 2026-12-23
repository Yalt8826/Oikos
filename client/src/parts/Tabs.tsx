import type { ReactNode } from 'react'
import './Tabs.css'

type Props<Name extends string> = {
  /** What the choice is about, for who cannot see it. */
  label: string
  tabs: readonly { name: Name; title: string; count?: number }[]
  chosen: Name
  onChoose: (name: Name) => void
  /** The list that is shown. */
  children: ReactNode
}

export function Tabs<Name extends string>({ label, tabs, chosen, onChoose, children }: Props<Name>) {
  return (
    <>
      <div className="tabs" role="tablist" aria-label={label}>
        {tabs.map(({ name, title, count = 0 }) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`tab-${name}`}
            aria-controls="tab-panel"
            aria-selected={name === chosen}
            onClick={() => onChoose(name)}
          >
            {title}
            {count > 0 && <small>{count}</small>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${chosen}`}>
        {children}
      </div>
    </>
  )
}
