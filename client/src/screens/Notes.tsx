import { useState } from 'react'
import { By } from '../parts/By'
import { Header } from '../parts/Header'
import '../parts/Log.css'
import { dayOf, type Day } from '../street/days'
import { waiting } from '../street/marks'
import type { Page } from '../street/ops'
import type { View } from '../street/store'
import { agentName, dayTitle, lostLine, timeOf } from './words'
import './Notes.css'

type Props = { view: View; today: Day; onNew: () => void; onPage: (page: Page) => void }

const FIRST_SHOWN = 30

/** The notebook, newest first. Yours and those you asked an agent to write. */
export function Notes({ view, today, onNew, onPage }: Props) {
  const { street, lostSince, queue, loaded } = view
  const pages = street.notebook.toReversed()
  const [all, setAll] = useState(false)
  const shown = all ? pages : pages.slice(0, FIRST_SHOWN)
  return (
    <main className="screen notes-page of-notes">
      <Header
        of="notes"
        title="Notes"
        note={pages.length > 0 ? `${pages.length} ${pages.length === 1 ? 'note' : 'notes'}` : ''}
        trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
      />
      <button type="button" className="dashed" onClick={onNew}>
        Write a note
      </button>
      {loaded && pages.length === 0 && (
        <p className="card nothing">Nothing written yet. Ideas you capture anywhere in the app land here.</p>
      )}
      {pages.length > 0 && (
        <ul className="card log">
          {shown.map((page) => (
            <li key={page.id}>
              <button type="button" onClick={() => onPage(page)}>
                <span className="text">{page.text}</span>
                <span className="meta">
                  <By name={agentName(page.actor)} after={writtenLine(page, today)} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {shown.length < pages.length && (
        <button type="button" className="dashed" onClick={() => setAll(true)}>
          Show all {pages.length}
        </button>
      )}
    </main>
  )
}

/** 'Today, 18:10' */
export const writtenLine = ({ written_at }: Page, today: Day) =>
  `${dayTitle(dayOf(new Date(written_at)), today)}, ${timeOf(written_at)}`
