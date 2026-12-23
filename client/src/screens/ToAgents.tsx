import { Icon } from '../parts/Icon'
import type { Change } from '../street/ops'
import { newsLine } from './words'
import './Agents.css'

type Props = { changes: readonly Change[]; onOpen: () => void }

/** Who changed how much, and the newest of it. Opens the whole list. */
export function ToAgents({ changes, onOpen }: Props) {
  const [newest] = changes
  return (
    <button type="button" className="to-agents" onClick={onOpen}>
      <Icon name="agents" size={24} />
      <span>
        <strong>{newsLine(changes)}</strong>
        {newest && <small>{newest.what}</small>}
      </span>
      <span className="go">
        <Icon name="back" />
      </span>
    </button>
  )
}
