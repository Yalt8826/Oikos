import { useEffect, useRef } from 'react'
import { endOf, isHome, lengthOf, type Pomodoro } from '../street/pomodoro'
import { airAt, hourOf, sunOn, wayOf } from './air'
import { landmarkOf } from './islands'
import { brightness, clamp, copy, dissolve, pick, size } from './paint'
import { camp, voyage } from './scenes'
import './Voyage.css'

/** Twelve pictures a second: enough for pixels, and easy on the battery. */
const FRAME_MS = 1000 / 12
/** How many points high. Everything in it was drawn for this. */
const HIGH = 137
/** Fewer points across than this, and the last of the dancers is cut off. */
const LEAST_WIDE = 272
/** In a break: how long the tent takes to go up or down, and the way to the feast. */
const PITCH_S = 12
const WALK_S = 4
const DISSOLVE_S = 0.9
/** From this brightness of the sky on, black letters stand out more than light ones. */
const DAYLIGHT = 0.17

type Props = {
  /** The round or break that goes on. Null for a session without rounds. */
  pomodoro: Pomodoro | null
  /** Told when the letters over it have to change: true over a bright sky. */
  onDaylight: (bright: boolean) => void
}

/** The ships at sea, or the crew ashore, under the sky of this moment. Drawn point by point: no pictures are loaded. */
export function Voyage({ pomodoro, onDaylight }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const latest = useRef({ pomodoro, onDaylight })
  useEffect(() => {
    latest.current = { pomodoro, onDaylight }
  })

  useEffect(() => {
    const on = canvas.current
    const context = on?.getContext('2d')
    if (!on || !context) return
    // Then the picture stands still, and is drawn anew once a second for the light and the way that is left.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let picture = context.createImageData(1, 1)
    let t = 100
    let last = 0
    let next = 0
    let shown = ''
    let bright: boolean | null = null
    let before: Uint32Array | null = null
    let share = 1

    const draw = () => {
      const { pomodoro, onDaylight } = latest.current
      const now = new Date()
      const sun = sunOn(now)
      const hour = hourOf(now)
      const outside = { air: airAt(hour, sun), way: wayOf(hour, sun) }
      const scene = pomodoro ? `${pomodoro.round} ${pomodoro.resting}` : 'at sea'
      if (shown && shown !== scene && !still) {
        before = copy()
        share = 0
      }
      shown = scene

      if (pomodoro?.resting) {
        const gone = (now.getTime() - Date.parse(pomodoro.since)) / 1000
        const left = ((endOf(pomodoro) ?? Infinity) - now.getTime()) / 1000
        const near = isHome(pomodoro) ? gone : Math.min(gone, left)
        const island = landmarkOf(pomodoro.round, pomodoro.rounds)
        camp(t, clamp(near / PITCH_S), clamp((near - PITCH_S) / WALK_S), island, outside)
      } else {
        const gone = pomodoro && (now.getTime() - Date.parse(pomodoro.since)) / 1000 / lengthOf(pomodoro)
        voyage(t, gone && clamp(gone), outside)
      }
      if (before && share < 1) dissolve(before, share)
      context.putImageData(picture, 0, 0)

      const isBright = brightness(pick(outside.air.sky, 1)) > DAYLIGHT
      if (isBright !== bright) onDaylight(isBright)
      bright = isBright
    }

    const fit = () => {
      const { clientWidth, clientHeight } = on
      if (!clientWidth || !clientHeight) return
      const wide = Math.max(LEAST_WIDE, Math.round((HIGH * clientWidth) / clientHeight))
      picture = size(wide, Math.round((wide * clientHeight) / clientWidth))
      on.width = picture.width
      on.height = picture.height
      before = null
      draw()
    }
    const tick = (time: number) => {
      next = requestAnimationFrame(tick)
      const passed = time - last
      if (passed < (still ? 1000 : FRAME_MS)) return
      last = time - (passed % FRAME_MS)
      const seconds = Math.min(passed / 1000, 1)
      if (!still) t += seconds
      share = Math.min(1, share + seconds / DISSOLVE_S)
      draw()
    }
    const watching = new ResizeObserver(fit)
    watching.observe(on)
    next = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(next)
      watching.disconnect()
    }
  }, [])

  const words = pomodoro?.resting
    ? 'The crew of a Greek ship resting ashore by their tent, in pixel art'
    : 'Greek ships at sea, in pixel art'
  return <canvas ref={canvas} className="voyage" role="img" aria-label={words} />
}
