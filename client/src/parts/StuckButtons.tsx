import { store } from '../app'
import type { Queued } from '../street/storage'

/** Retry, and after a second refusal a way to let go of the change. */
export function StuckButtons({ item }: { item: Queued }) {
  return (
    <span className="stuck-buttons">
      {(item.refusals ?? 0) > 1 && (
        <button type="button" className="outlined" onClick={() => void store.drop(item.key)}>
          Discard
        </button>
      )}
      <button type="button" className="outlined" onClick={() => void store.retry(item.key)}>
        Retry
      </button>
    </span>
  )
}
