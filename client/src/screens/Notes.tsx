import { useState } from 'react'
import { useView, useWide } from '../app'
import { By } from '../parts/By'
import { Columns } from '../parts/Columns'
import { Header } from '../parts/Header'
import { Icon } from '../parts/Icon'
import '../parts/Log.css'
import { Thumb } from '../parts/Photo'
import { Section } from '../parts/Section'
import { TagBar } from '../parts/Tags'
import { PageForm } from '../sheets/PageSheet'
import { dayOf, type Day, type DayEnd } from '../street/days'
import { waiting } from '../street/marks'
import type { Page } from '../street/ops'
import type { Queued } from '../street/storage'
import type { View } from '../street/store'
import { tagsIn } from '../street/tags'
import { agentName, dayTitle, lostLine, timeOf } from './words'
import './Notes.css'

type Props = {
  view: View
  today: Day
  /** Only the notes with this tag. */
  tag: string | null
  onTag: (tag: string | null) => void
  onNew: () => void
  onPage: (page: Page) => void
}

const FIRST_SHOWN = 30

/** The notebook, newest first. Yours and those you asked an agent to write. */
export function Notes({ view, today, tag, onTag, onNew, onPage }: Props) {
  const { street, lostSince, queue, loaded } = view
  const all = street.notebook.toReversed()
  const tags = tagsIn(all)
  const pages = tag === null ? all : all.filter((page) => page.tags?.includes(tag))
  const [newest, ...older] = pages
  const list = { queue, today, onPage }
  const header = (
    <Header
      of="notes"
      title="Notes"
      note={all.length > 0 ? `${all.length} ${all.length === 1 ? 'note' : 'notes'}` : ''}
      trouble={lostSince ? lostLine(lostSince, waiting(queue)) : ''}
    />
  )
  const bar = tags.length > 0 && <TagBar tags={tags} all={all.length} chosen={tag} onChoose={onTag} />
  const none = (
    <p className="card nothing">Nothing written yet. Ideas you capture anywhere in the app land here.</p>
  )

  if (useWide()) {
    return (
      <main className="screen notes-page of-notes">
        {header}
        {bar}
        <Columns>
          <>
            <Section of="notes" icon="write" title="New note">
              {/* On a PC the page has the form itself, with nothing to open first. */}
              <PageForm key={tag} notebook={street.notebook} queue={queue} tag={tag} />
            </Section>
            {newest && (
              <Section of="notes" icon="notes" title="The newest">
                <div className="newest">
                  <Pages {...list} pages={[newest]} />
                </div>
              </Section>
            )}
          </>
          <Section of="notes" icon="notes" title="Older notes">
            {older.length > 0 ? (
              <Pages key={tag} {...list} pages={older} />
            ) : (
              loaded && (newest ? <p className="card nothing">None yet.</p> : none)
            )}
          </Section>
        </Columns>
      </main>
    )
  }
  return (
    <main className="screen notes-page of-notes">
      {header}
      {bar}
      <button type="button" className="dashed" onClick={onNew}>
        Write a note
      </button>
      {loaded && !newest && none}
      {newest && <Pages key={tag} {...list} pages={pages} />}
    </main>
  )
}

type PagesProps = { pages: readonly Page[]; queue: readonly Queued[] } & Pick<Props, 'today' | 'onPage'>

function Pages({ pages, queue, today, onPage }: PagesProps) {
  const { day_ends } = useView().street
  const [all, setAll] = useState(false)
  const shown = all ? pages : pages.slice(0, FIRST_SHOWN)
  return (
    <>
      <ul className="card log">
        {shown.map((page) => (
          <li key={page.id}>
            <button type="button" className={page.photo ? 'with-photo' : undefined} onClick={() => onPage(page)}>
              <span className="text">{page.text}</span>
              {page.tags && page.tags.length > 0 && (
                <span className="step">
                  <Icon name="tag" size={17} />
                  {page.tags.join(', ')}
                </span>
              )}
              <span className="meta">
                <By name={agentName(page.actor)} after={writtenLine(page, today, day_ends)} />
              </span>
              {page.photo && <Thumb of="notes" id={page.id} queue={queue} />}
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

/** 'Today, 18:10' */
export const writtenLine = ({ written_at }: Page, today: Day, ends: readonly DayEnd[]) =>
  `${dayTitle(dayOf(new Date(written_at), ends), today)}, ${timeOf(written_at)}`
