import { Children, type ReactNode } from 'react'
import { useWide } from '../app'
import './Columns.css'

/** Two or three parts of a page: side by side on a PC, one after the other on the phone. */
export function Columns({ children }: { children: ReactNode }) {
  if (!useWide()) return children
  return (
    <div className="columns" data-count={Children.count(children)}>
      {Children.map(children, (child) => (
        <div>{child}</div>
      ))}
    </div>
  )
}
