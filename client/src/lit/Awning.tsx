/** The striped awning over the Kiosk and every sheet. */
export function Awning({ stripes, width, height }: { stripes: number; width: number; height: number }) {
  const round = width / 2
  const shape = (from: number) =>
    Array.from({ length: stripes }, (_, n) => n)
      .filter((n) => n % 2 === from)
      .map((n) => {
        const [x, end] = [n * width, (n + 1) * width]
        return `M${x} 0H${end}V${height - round}A${round} ${round} 0 0 1 ${x} ${height - round}z`
      })
      .join('')
  return (
    <svg className="awning" viewBox={`0 0 ${stripes * width} ${height}`} aria-hidden="true">
      <path fill="var(--awning)" d={shape(0)} />
      <path fill="var(--awning-cream)" d={shape(1)} />
    </svg>
  )
}
