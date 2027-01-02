/** Line drawings on a 24-unit square. docs/design/01-FOUNDATIONS.md, Drawing. */
const SHAPES = {
  today: 'M3 21V6h16v8H8v-3.5h6',
  /** A sundial. */
  calendar: 'M4 17a8 8 0 0 1 16 0zM12 17V5.5M12 17l5-5.2M3 21h18',
  /** A cake with one candle, and a bell. */
  birthday: 'M4 20.500v-8h16v8zM4 16.500c2.700 2 5.300-2 8 0s5.300 2 8 0M12 12.500V8.500M12 3c1.700 2 1.700 3.500 0 3.500s-1.700-1.500 0-3.500z',
  reminder: 'M6 17v-6a6 6 0 0 1 12 0v6M3.500 17h17M10.500 20.500h3M12 5V3',
  /** The kinds of activities: a screen, a die, a dumbbell, and a spark for all the rest. */
  watched: 'M3.5 5h17v12h-17zM10.5 8.5l4 2.500-4 2.500zM8 21h8',
  played: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
  trained: 'M3 10v4M6.500 7v10M17.500 7v10M21 10v4M6.500 12h11',
  other: 'M12 4v5M12 15v5M4 12h5M15 12h5M6.500 6.500l2.500 2.500M15 15l2.500 2.500M17.500 6.500L15 9M9 15l-2.500 2.500',
  tasks: 'M5 21V9M19 21V9M9.5 11v7M14.5 11v7M3 5h18v4H3zM3 21h18',
  habits:
    'M12 21c-5-3-8-6.5-8-10a6 6 0 0 1 3-5M12 21c5-3 8-6.5 8-10a6 6 0 0 0-3-5M12 21V9M12 9c-2-1.5-2-4 0-6 2 2 2 4.5 0 6z',
  food: 'M5 3h14v4c0 3-2 4-4 4H9C7 11 5 10 5 7zM12 11v10M8 21h8',
  notes: 'M5 4h14v16H5zM9 4v16M12 9h4M12 13h4',
  camera: 'M4 7.5h3.5L9 5h6l1.5 2.5H20V19H4zM12 9.8a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 0 0 0-6.4z',
  laurel:
    'M4 20c8-2 12-8 13-16M8 15c-2-1-2.5-3-2-5 2 .5 3 2 3 4M12 11c-2-1-2.5-3-2-5 2 .5 3 2 3 4',
  step: 'M6 4v8a4 4 0 0 0 4 4h9M15 11.5l4.500 4.500-4.500 4.500',
  tag: 'M4 4h8.5l8 8-8.500 8.500-8-8zM8.500 8.500h.01',
  /** The two kinds of sessions: an hourglass, and a tomato for a pomodoro. */
  session:
    'M6 3h12M6 21h12M7.500 3v3.500c0 2.800 3.500 3.500 3.500 5.500s-3.500 2.700-3.500 5.500V21M16.500 3v3.500c0 2.800-3.500 3.500-3.500 5.500s3.500 2.700 3.500 5.500V21',
  pomodoro:
    'M12 8c-4.500-1.800-8.500.700-8.500 5.300C3.500 18 7 21 12 21s8.500-3 8.500-7.700c0-4.600-4-7.100-8.500-5.300zM12 8V3.500M12 8c-1-2.300-2.800-3.200-5-3M12 8c1-2.300 2.800-3.200 5-3',
  add: 'M12 5v14M5 12h14',
  tick: 'M5 12.5l4.7 4.7L19 7.5',
  repeat: 'M5 12a7 7 0 0 1 12-5l2 2M19 4v5h-5M19 12a7 7 0 0 1-12 5l-2-2M5 20v-5h5',
  write: 'M4 20l1-4.5L16.5 4l3.5 3.5L8.5 19zM14 6.5l3.5 3.5',
  play: 'M8 5l11 7-11 7z',
  back: 'M15 5l-7 7 7 7',
  on: 'M9 5l7 7-7 7',
  quote: 'M10 7H5v5.5h5V7zM10 12.5c0 2.5-1.5 4-4 4.5M19 7h-5v5.5h5V7zM19 12.5c0 2.5-1.5 4-4 4.5',
  agents:
    'M5 4c2 1.5 4 2 7 2s5-.5 7-2v10a7 7 0 0 1-14 0zM9 9.2a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 0 0 0-3.8zM15 9.2a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 0 0 0-3.8zM12 14v2.2',
  settings:
    'M4 8h9M19 8h1M4 16h1M11 16h9M16 5a3 3 0 1 0 0 6a3 3 0 0 0 0-6zM8 13a3 3 0 1 0 0 6a3 3 0 0 0 0-6z',
  /** Two links of the chain. */
  lock: 'M10.5 13.500a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M13.500 10.500a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
  keys: 'M3 6.5h18v11H3zM7 10.5h.01M11 10.5h.01M15 10.5h.01M8 14h8',
  out: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9',
} as const
export type IconName = keyof typeof SHAPES

type Props = { name: IconName; size?: number; weight?: number }

/** Always beside words or inside a labelled button, so it is never read out. */
export function Icon({ name, size = 20, weight = 1.8 }: Props) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={SHAPES[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
