import { useEffect, useState, type ClipboardEvent, type DragEvent } from 'react'
import { store } from './app'
import type { Op } from './street/ops'
import type { Queued } from './street/storage'

/** The longest side. Enough to tell a bowl from a plate, and to read what is on a board. */
export const OF_A_MEAL = 1280
export const TO_READ = 2048
const QUALITY = 0.8

/**
 * A picture made small, as the JPEG text that is sent. Drawing it anew also leaves out what the
 * camera wrote into the file, such as where it was taken.
 */
async function shrink(file: File, longest: number): Promise<string> {
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
    const scale = Math.min(1, longest / Math.max(image.naturalWidth, image.naturalHeight))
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

/** A picture for what is being written: taken, chosen, dropped or pasted. `takes` goes on the form. */
export function useNewPhoto(longest: number) {
  const [photo, setPhoto] = useState<string | null>(null)
  const [state, setState] = useState<'' | 'reading' | 'unreadable'>('')
  const [over, setOver] = useState(false)

  const pick = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    setState('reading')
    try {
      setPhoto(await shrink(file, longest))
      setState('')
    } catch {
      setState('unreadable')
    }
  }
  const takes = {
    onDragOver: (event: DragEvent) => {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      setOver(true)
    },
    onDragLeave: () => setOver(false),
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      setOver(false)
      void pick(event.dataTransfer.files)
    },
    onPaste: (event: ClipboardEvent) => {
      if (event.clipboardData.files.length === 0) return // words go into the field as always
      event.preventDefault()
      void pick(event.clipboardData.files)
    },
  }
  return { photo, state, over, pick, remove: () => setPhoto(null), takes }
}
export type NewPhoto = ReturnType<typeof useNewPhoto>

export type PhotoOf = 'meals' | 'notes'

/** Photos already fetched, by address. A photo never changes. */
const fetched = new Map<string, string>()

function unsentPhoto(op: Op, of: PhotoOf, id: string): string | undefined {
  if (of === 'meals') return op.do === 'add-meal' && op.meal.id === id ? op.photo : undefined
  if (op.do === 'add-page') return op.page.id === id ? op.photo : undefined
  return op.do === 'edit-page' && op.id === id ? op.photo : undefined
}

/** What to show for a photo: ours while it waits to be sent, afterwards the server's. */
export function usePhoto(of: PhotoOf, id: string, queue: readonly Queued[], wanted = true): string | null {
  const path = `/${of}/${id}/photo`
  const unsent = queue.map(({ op }) => unsentPhoto(op, of, id)).find(Boolean)
  const [arrived, setArrived] = useState<string | null>(null)
  const known = (unsent && asSource(unsent)) ?? arrived ?? fetched.get(path) ?? null
  useEffect(() => {
    if (known || !wanted) return
    let here = true
    store
      .file(path)
      .then((blob) => {
        const source = URL.createObjectURL(blob)
        fetched.set(path, source)
        if (here) setArrived(source)
      })
      .catch(() => undefined) // offline: the words are there without it
    return () => {
      here = false
    }
  }, [path, known, wanted])
  return known
}
