import { useEffect, useState } from 'react'
import { store } from './app'
import type { Queued } from './street/storage'

/** Enough to tell a bowl from a plate, and a tenth of what a camera makes. */
const LONGEST_SIDE = 1280
const QUALITY = 0.8

/**
 * A picture made small, as the JPEG text that is sent. Drawing it anew also leaves out what the
 * camera wrote into the file, such as where it was taken.
 */
export async function shrink(file: File): Promise<string> {
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
    const scale = Math.min(1, LONGEST_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', QUALITY).split(',')[1] ?? ''
  } finally {
    URL.revokeObjectURL(image.src)
  }
}

export const asSource = (photo: string) => `data:image/jpeg;base64,${photo}`

/** Photos already fetched, by meal. A photo never changes. */
const fetched = new Map<string, string>()

/** What to show for a meal's photo: ours while it waits to be sent, afterwards the server's. */
export function usePhoto(mealId: string, queue: readonly Queued[]): string | null {
  const unsent = queue.find(({ op }) => op.do === 'add-meal' && op.meal.id === mealId)?.op
  const own = unsent?.do === 'add-meal' && unsent.photo ? asSource(unsent.photo) : null
  const [arrived, setArrived] = useState<string | null>(null)
  const known = own ?? arrived ?? fetched.get(mealId) ?? null
  useEffect(() => {
    if (known) return
    let here = true
    store
      .file(`/meals/${mealId}/photo`)
      .then((blob) => {
        const source = URL.createObjectURL(blob)
        fetched.set(mealId, source)
        if (here) setArrived(source)
      })
      .catch(() => undefined) // offline: the meal's words are there without it
    return () => {
      here = false
    }
  }, [mealId, known])
  return known
}
