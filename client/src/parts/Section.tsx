import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import type { Owner } from './GreekKey'
import './Section.css'

type Props = { of: Owner; icon: IconName; title: string; note?: string; label?: string; children: ReactNode }

/** A heading in its page's colour, with that page's part of the day under it. */
export function Section({ of, icon, title, note, label, children }: Props) {
  return (
    <section className={`section of-${of}`} aria-label={label ?? title}>
      <div className="heading">
        <h2>
          <Icon name={icon} size={18} />
          {title}
        </h2>
        {note && <span>{note}</span>}
      </div>
      {children}
    </section>
  )
}
