import type { Mark } from './HabitCard'

/** The tick of a task. */
export function TickBox({ mark }: { mark: Mark }) {
  return (
    <svg className="tick-box" data-mark={mark} width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <rect className="frame" x="2" y="2" width="20" height="20" rx="6" />
      <g className="filled">
        <rect x="1" y="1" width="22" height="22" rx="6" />
        <path d="M6.5 12.5l3.8 3.8 7.2-8.3" />
      </g>
      {mark === 'queued' && <path className="waiting" d="M7 12.5l3.5 3.5 6.5-7.5" />}
      {mark === 'stuck' && <path className="waiting" d="M12 6.5v7M12 17v.2" />}
    </svg>
  )
}
