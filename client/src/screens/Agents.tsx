import { useEffect, useState } from 'react'
import { seeAgents, store } from '../app'
import '../parts/By.css'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { dayOf, type Day, type DayEnd } from '../street/days'
import { waiting } from '../street/marks'
import type { Change } from '../street/ops'
import { Refused } from '../street/server'
import type { View } from '../street/store'
import { agentName, dayTitle, lostLine, timeOf } from './words'
import './Agents.css'

type Props = { view: View; today: Day; onBack: () => void; backTo: string }

/** Everything the agents changed in the last two weeks, each with a way to take it back. */
export function Agents({ view, today, onBack, backTo }: Props) {
  const { street, lostSince, queue, loaded } = view
  const { changes, day_ends } = street
  useEffect(() => seeAgents(changes), [changes])
  const days = [...new Set(changes.map((change) => dayIt(change, day_ends)))]

  return (
    <main className="screen agents">
      <Header
        of="home"
        title="Agents"
        onBack={onBack}
        backTo={backTo}
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      {loaded && changes.length === 0 && (
        <p className="card nothing">Nothing yet. What your agents add or change is listed here for two weeks.</p>
      )}
      {days.map((day) => (
        <Section key={day} of="home" icon="agents" title={dayTitle(day, today)}>
          <ul className="card">
            {changes
              .filter((change) => dayIt(change, day_ends) === day)
              .map((change) => (
                <ChangeRow key={change.id} change={change} />
              ))}
          </ul>
        </Section>
      ))}
    </main>
  )
}

const dayIt = ({ at }: Change, ends: readonly DayEnd[]) => dayOf(new Date(at), ends)

function ChangeRow({ change }: { change: Change }) {
  const [busy, setBusy] = useState(false)
  const [trouble, setTrouble] = useState('')
  const undo = async () => {
    setBusy(true)
    setTrouble('')
    try {
      await store.undo(change.id)
    } catch (error) {
      setTrouble(error instanceof Refused ? error.message : 'No connection, so it was not undone.')
    } finally {
      setBusy(false)
    }
  }
  const by = change.undone_by && (agentName(change.undone_by) || 'you')
  return (
    <li className="change" data-undone={Boolean(by)}>
      <span className="words">
        <span className="what">{change.what}</span>
        <span className="meta">
          <strong className="agent">{agentName(change.actor)}</strong>, {timeOf(change.at)}
          {by && `. Undone by ${by}`}
        </span>
        {trouble && (
          <span className="meta failed" role="alert">
            {trouble}
          </span>
        )}
      </span>
      {!by && (
        <button
          type="button"
          className="outlined"
          disabled={busy}
          aria-label={`Undo: ${change.what}`}
          onClick={() => void undo()}
        >
          {busy ? 'Undoing' : 'Undo'}
        </button>
      )}
    </li>
  )
}
