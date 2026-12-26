import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { Day } from '../street/days'
import { heldFrom, type Held, type Place } from '../street/moving'

/** Minutes. */
const STEP = 15
/** So far, in pixels, a click may slip. */
const SLIP = 6

export type Moving = { held: Held; long: number; to: Place | null }

type Props = {
  /** For how many minutes it is planned. Nothing: it can't be moved. */
  longOf: (held: Held) => number | undefined
  onDrop: (held: Held, to: Place) => void
}

/**
 * With a mouse, what has data-held can be dragged onto a column with data-day. On a phone a finger scrolls.
 * One with data-middle has its hour there, and not at its top.
 * Esc, or letting go beside the hours, leaves everything as it was.
 */
export function useDragging({ longOf, onDrop }: Props) {
  const [moving, setMoving] = useState<Moving | null>(null)
  const listening = useRef<AbortController>(undefined)
  /** Letting go is a click too, on whatever is there. */
  const justDropped = useRef(false)
  useEffect(() => () => listening.current?.abort(), [])

  const onPointerDown = (down: PointerEvent<HTMLElement>) => {
    const block = (down.target as Element).closest<HTMLElement>('[data-held]')
    if (!block || down.pointerType !== 'mouse' || down.button !== 0) return
    const held = heldFrom(block.dataset.held ?? '')
    const long = longOf(held)
    if (long === undefined) return
    const ground = down.currentTarget
    // Taken by its middle it hangs from there; from a list it is taken by its start.
    const { top, height } = block.getBoundingClientRect()
    const start = 'middle' in block.dataset ? top + height / 2 : top
    const grip = block.closest('[data-day]') ? down.clientY - start : 0
    let now: Moving | null = null
    let left = false
    let [x, y] = [down.clientX, down.clientY]
    listening.current?.abort()
    const { signal } = (listening.current = new AbortController())
    const end = () => {
      listening.current?.abort()
      setMoving(null)
    }
    const follow = () => {
      now = { held, long, to: placeAt(ground, x, y - grip, long) }
      setMoving(now)
    }
    addEventListener(
      'pointermove',
      ({ clientX, clientY }) => {
        if (left || (!now && Math.hypot(clientX - down.clientX, clientY - down.clientY) < SLIP)) return
        ;[x, y] = [clientX, clientY]
        follow()
      },
      { signal },
    )
    addEventListener(
      'pointerup',
      () => {
        end()
        if (!now) return
        justDropped.current = true
        setTimeout(() => (justDropped.current = false))
        if (now.to && !left) onDrop(held, now.to)
      },
      { signal },
    )
    // The page can be turned under it with the wheel, and at the edge of the window the browser does that by itself.
    addEventListener('scroll', () => now && !left && follow(), { signal })
    addEventListener('pointercancel', end, { signal })
    addEventListener(
      'keydown',
      ({ key }) => {
        if (key !== 'Escape') return
        left = true
        setMoving(null)
      },
      { signal },
    )
  }
  const onClickCapture = (click: MouseEvent) => {
    if (justDropped.current) click.stopPropagation()
  }
  return { moving, ground: { onPointerDown, onClickCapture, 'data-moving': moving ? true : undefined } }
}

/** The day and minute at a point of the page, if there are hours. */
function placeAt(ground: HTMLElement, x: number, y: number, long: number): Place | null {
  for (const column of ground.querySelectorAll<HTMLElement>('[data-day]')) {
    const { left, right, top, bottom, height } = column.getBoundingClientRect()
    if (x < left || x >= right) continue
    if (y < top - 30 || y > bottom) return null
    const [first, last] = [Number(column.dataset.first) * 60, Number(column.dataset.last) * 60]
    const minute = Math.round((first + ((y - top) / height) * (last - first)) / STEP) * STEP
    return { day: column.dataset.day as Day, from: Math.max(first, Math.min(last - long, minute)) }
  }
  return null
}
