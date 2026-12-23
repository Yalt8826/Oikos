import type { Light } from './Building'

/** The tick of a task: a small window that lights up. */
export function TickWindow({ light }: { light: Light }) {
  return (
    <svg className="tick-window" data-light={light} width="26" height="34" aria-hidden="true">
      <path className="mullion dark" d="M13 1v32M1 13h24" />
      <g className="glow">
        <rect className="pane" x="1" y="1" width="24" height="32" />
        <path className="mullion" d="M13 1v32M1 13h24" />
      </g>
      {light === 'queued' && (
        <>
          <rect className="behind" x="1" y="1" width="24" height="32" />
          <rect className="pane" x="1" y="1" width="24" height="17" />
          <path className="mullion" d="M1 5.5h24M1 9.5h24M1 13.5h24M1 17.5h24" />
        </>
      )}
      {light === 'stuck' && (
        <>
          <path className="pane" d="M1 1h24v8L1 25z" />
          <path className="mullion" d="M1 8.5l24-5M1 14.5l24-8.7M1 20l24-12.4" />
        </>
      )}
      <rect className="edge" x="1" y="1" width="24" height="32" />
    </svg>
  )
}
