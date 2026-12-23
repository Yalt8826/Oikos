import { useState } from 'react'
import { useWide } from '../app'
import { By } from '../parts/By'
import { Columns } from '../parts/Columns'
import { SheetActions, Writing } from '../parts/Form'
import { Header } from '../parts/Header'
import '../parts/Log.css'
import { Section } from '../parts/Section'
import { dayOf, type Day } from '../street/days'
import { waiting } from '../street/marks'
import type { Page } from '../street/ops'
import type { View } from '../street/store'
import { savePage } from '../writing'
import { agentName, dayTitle, lostLine, timeOf } from './words'
import './Notes.css'

type Props = { view: View; today: Day; onNew: () => void; onPage: (page: Page) => void }

const FIRST_SHOWN = 30

/** The notebook, newest first. Yours and those you asked an agent to write. */
export function Notes({ view, today, onNew, onPage }: Props) {
  const { street, lostSince, queue, loaded } = view
  const pages = street.notebook.toReversed()
  const [newest, ...older] = pages
  const header = (
    <Header
      of="notes"
      title="Notes"
      note={pages.length > 0 ? `${pages.length} ${pages.length === 1 ? 'note' : 'notes'}` : ''}
      trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
    />
  )
  const none = (
    <p className="card nothing">Nothing written yet. Ideas you capture anywhere in the app land here.</p>
  )

  if (useWide()) {
    return (
      <main className="screen notes-page of-notes">
        {header}
        <Columns>
          <>
            <Section of="notes" icon="write" title="New note">
              <NewNote />
            </Section>
            {newest && (
              <Section of="notes" icon="notes" title="The newest">
                <div className="newest">
                  <Pages pages={[newest]} today={today} onPage={onPage} />
                </div>
              </Section>
            )}
          </>
          <Section of="notes" icon="notes" title="Older notes">
            {loaded && !newest ? none : <Pages pages={older} today={today} onPage={onPage} />}
          </Section>
        </Columns>
      </main>
    )
  }
  return (
    <main className="screen notes-page of-notes">
      {header}
      <button type="button" className="dashed" onClick={onNew}>
        Write a note
      </button>
      {loaded && !newest && none}
      {newest && <Pages pages={pages} today={today} onPage={onPage} />}
    </main>
  )
}

function Pages({ pages, today, onPage }: { pages: readonly Page[] } & Pick<Props, 'today' | 'onPage'>) {
  const [all, setAll] = useState(false)
  const shown = all ? pages : pages.slice(0, FIRST_SHOWN)
  return (
    <>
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
      {shown.length < pages.length && (
        <button type="button" className="dashed" onClick={() => setAll(true)}>
          Show all {pages.length}
        </button>
      )}
    </>
  )
}

/** On a PC the page has the box itself, with nothing to open first. */
function NewNote() {
  const [text, setText] = useState('')
  const said = text.trim()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!said) return
        savePage(undefined, said)
        setText('')
      }}
    >
      <Writing
        label="Note"
        hideLabel
        placeholder="Write a note"
        value={text}
        onChange={setText}
        maxLength={10_000}
      />
      <SheetActions
        main={
          <button type="submit" disabled={!said}>
            Add note
          </button>
        }
      />
    </form>
  )
}

/** 'Today, 18:10' */
export const writtenLine = ({ written_at }: Page, today: Day) =>
  `${dayTitle(dayOf(new Date(written_at)), today)}, ${timeOf(written_at)}`
