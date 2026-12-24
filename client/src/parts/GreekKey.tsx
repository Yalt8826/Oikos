import { useId } from 'react'
import './GreekKey.css'

/** Whose colour something wears. Home wears everyone's. */
export type Owner = 'home' | 'calendar' | 'tasks' | 'habits' | 'food' | 'notes'

const EVERYONE = ['calendar', 'tasks', 'habits', 'food', 'notes'] as const

/** The band under every title: the page's own colour, or on home one stretch for each page. */
export function GreekKey({ of }: { of: Owner }) {
  const id = useId()
  return (
    <div className="greek-key" aria-hidden="true">
      {(of === 'home' ? EVERYONE : [of]).map((owner) => (
        <svg key={owner} className={`of-${owner}`} height="11">
          <pattern id={`${id}-${owner}`} width="18" height="11" patternUnits="userSpaceOnUse">
            <path d="M1 10V1.5H14.5V7.5H6V4.5H10" />
          </pattern>
          <rect width="100%" height="11" fill={`url(#${id}-${owner})`} />
        </svg>
      ))}
    </div>
  )
}
