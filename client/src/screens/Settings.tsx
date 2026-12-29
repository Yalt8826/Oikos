import { useState } from 'react'
import { NAMES, onPhone, PLACES, store } from '../app'
import { Columns } from '../parts/Columns'
import { Header } from '../parts/Header'
import { Icon } from '../parts/Icon'
import { Section } from '../parts/Section'
import { dateName, weekdayName } from '../street/days'
import { waiting } from '../street/marks'
import type { Quote } from '../street/ops'
import type { View } from '../street/store'
import { ToAgents } from './ToAgents'
import { ToLock } from './ToLock'
import { lostLine, timeOf } from './words'
import './Settings.css'

type Props = { view: View; onQuote: (quote?: Quote) => void; onAgents: () => void; onLock: () => void }

const KEYS: [string[], string][] = [
  [['N'], 'Capture, from any page'],
  [['1', '…', String(PLACES.length)], PLACES.map((place) => NAMES[place]).join(', ')],
  [['Space'], 'Start or stop a session, on the page of a task'],
  [['Ctrl', 'Enter'], 'Save what you are writing. In Capture: as a note'],
  [['Esc'], 'Close a window, or leave a field'],
]

export function Settings({ view, onQuote, onAgents, onLock }: Props) {
  const { queue, lostSince, street } = view
  const nights = street.day_ends.slice(-7).toReversed()
  const quotes = street.quotes.toReversed() // the newest is the one just added
  return (
    <main className="screen settings">
      <Header of="home" title="Settings" trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''} />
      <Columns>
        <Section of="home" icon="quote" title="Quotes" note={quotes.length > 0 ? `${quotes.length}, one each day` : ''}>
          {quotes.length > 0 ? (
            <ul className="card quotes">
              {quotes.map((quote) => (
                <li key={quote.id}>
                  <button type="button" onClick={() => onQuote(quote)}>
                    <span>{quote.text}</span>
                    {quote.author && <small>{quote.author}</small>}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card nothing">Add the ones you like. Today shows one of them, a different one each day.</p>
          )}
          <button type="button" className="dashed" onClick={() => onQuote()}>
            Add a quote
          </button>
        </Section>
        <>
          <Section of="home" icon="agents" title="Agents" note="The last two weeks">
            <ToAgents changes={street.changes} onOpen={onAgents} />
          </Section>
          {onPhone && (
            <Section of="home" icon="lock" title="Closed apps" note="While you work">
              <ToLock onOpen={onLock} />
            </Section>
          )}
          {nights.length > 0 && (
            <Section of="home" icon="today" title="Stopped working" note="When you started the next day">
              <ul className="card nights">
                {nights.map(({ day, ended_at }) => (
                  <li key={day}>
                    <span>
                      {weekdayName(day)}, {dateName(day)}
                    </span>
                    <strong>{timeOf(ended_at)}</strong>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {!onPhone && (
            <Section of="home" icon="keys" title="Keys">
              <dl className="card keys">
                {KEYS.map(([keys, what]) => (
                  <div key={what}>
                    <dt>
                      {keys.map((key) => (
                        <kbd key={key}>{key}</kbd>
                      ))}
                    </dt>
                    <dd>{what}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}
          <SignOut unsaved={queue.length} />
        </>
      </Columns>
    </main>
  )
}

/** Asks once more only when changes would be lost. */
function SignOut({ unsaved }: { unsaved: number }) {
  const [warned, setWarned] = useState(false)
  return (
    <div className="sign-out">
      {warned && (
        <p className="hint" role="alert">
          {unsaved === 1 ? '1 thing has' : `${unsaved} things have`} not been saved yet and would be lost.
        </p>
      )}
      <button type="button" onClick={() => (unsaved > 0 && !warned ? setWarned(true) : void store.signOut())}>
        <Icon name="out" />
        {warned ? 'Sign out anyway' : 'Sign out'}
      </button>
    </div>
  )
}
