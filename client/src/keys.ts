import { useEffect, useRef } from 'react'
import { PLACES, type Place } from './app'

type Does = {
  onCapture: () => void
  onPlace: (place: Place) => void
  /** Starts or stops a session. Nothing on a page without sessions. */
  onSpace: (() => void) | undefined
}

/** What a PC's keys do. Writing comes first: in a field only Esc and Ctrl+Enter mean anything. */
export function useKeys(does: Does, sheetOpen: boolean) {
  const latest = useRef({ ...does, sheetOpen })
  useEffect(() => {
    latest.current = { ...does, sheetOpen }
  })
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { onCapture, onPlace, onSpace, sheetOpen } = latest.current
      const { key, target } = event
      if (event.repeat || event.isComposing || !(target instanceof HTMLElement)) return
      if (target instanceof HTMLOptionElement) return // an open list has the keys to itself
      if (key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        const main = target.closest('form')?.querySelector<HTMLButtonElement>('[type=submit]')
        if (!main) return
        event.preventDefault()
        return main.click()
      }
      if (sheetOpen || event.ctrlKey || event.metaKey || event.altKey) return
      if (target.matches('input, textarea, select')) return key === 'Escape' ? target.blur() : undefined

      const place = PLACES[Number(key) - 1]
      // Space presses the button that has the focus, as everywhere.
      const act =
        key.toLowerCase() === 'n'
          ? onCapture
          : key === ' ' && !target.closest('button')
            ? onSpace
            : place && (() => onPlace(place))
      if (!act) return
      event.preventDefault()
      act()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

/** A picture dropped beside its box must not open in place of the app, as browsers do by themselves. */
export function useNoStrayDrops() {
  useEffect(() => {
    const stay = (event: DragEvent) => {
      if (event.defaultPrevented) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'none'
    }
    window.addEventListener('dragover', stay)
    window.addEventListener('drop', stay)
    return () => {
      window.removeEventListener('dragover', stay)
      window.removeEventListener('drop', stay)
    }
  }, [])
}
