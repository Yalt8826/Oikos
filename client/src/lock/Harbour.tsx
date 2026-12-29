import { useEffect, useRef } from 'react'
import { airAt, hourOf, sunOn, wayOf } from '../voyage/air'
import { harbour } from '../voyage/harbour'
import { clamp, size } from '../voyage/paint'

const FRAME_MS = 1000 / 12
/** Every point is so many pixels of the page wide. */
const POINT = 3
/** The chain comes up, and then nothing moves any more: this should not be worth a visit. */
const RISES_S = 1.9
const STILL_S = 2.4

/** A chain closes the way out to sea. */
export function Harbour() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const on = canvas.current
    const context = on?.getContext('2d')
    if (!on || !context) return
    let picture = context.createImageData(1, 1)
    let seconds = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? STILL_S : 0
    let last: number | null = null
    let next = 0

    const draw = () => {
      const now = new Date()
      const [sun, hour] = [sunOn(now), hourOf(now)]
      const k = clamp((seconds - 0.2) / (RISES_S - 0.2))
      harbour(100 + seconds, 1 - (1 - k) ** 2, { air: airAt(hour, sun), way: wayOf(hour, sun) })
      context.putImageData(picture, 0, 0)
    }
    const fit = () => {
      if (!on.clientWidth || !on.clientHeight) return
      picture = size(Math.round(on.clientWidth / POINT), Math.round(on.clientHeight / POINT))
      on.width = picture.width
      on.height = picture.height
      draw()
    }
    const tick = (time: number) => {
      const passed = last === null ? FRAME_MS : time - last
      if (passed >= FRAME_MS) {
        last = time
        seconds = Math.min(STILL_S, seconds + Math.min(passed, 250) / 1000)
        draw()
      }
      if (seconds < STILL_S) next = requestAnimationFrame(tick)
    }
    const watching = new ResizeObserver(fit)
    watching.observe(on)
    next = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(next)
      watching.disconnect()
    }
  }, [])
  return <canvas ref={canvas} className="harbour" role="img" aria-label="A chain across the mouth of a harbour, in pixel art" />
}
