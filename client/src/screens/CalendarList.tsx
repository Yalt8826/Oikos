import { useMemo, useState } from 'react'
import { useMinutes } from '../app'
import { ActivityRow } from '../parts/ActivityRow'
import { By } from '../parts/By'
import { EventRow } from '../parts/EventRow'
import { Icon } from '../parts/Icon'
import { Section } from '../parts/Section'
import { ComingRow } from '../parts/TaskRow'
import { comingUp, findIn, type Listed } from '../street/calendar'
import { addDays, dateName, type Day } from '../street/days'
import type { View } from '../street/store'
import { firstWords } from '../writing'
import { isOver, type Opens } from './CalendarDay'
import { TickableTask } from './TickableTask'
import { agentName, dayTitle, joinLines, taskLine } from './words'

type Props = Pick<Opens, 'onEvent' | 'onActivity' | 'onTask' | 'onPlan'> & { view: View; today: Day }

const TWO_WEEKS = 14

/** The coming days one after the other, and a way to find anything in any of them. */
export function CalendarList({ view, today, onEvent, onActivity, onTask, onPlan }: Props) {
  const { street } = view
  const now = useMinutes()
  const [words, setWords] = useState('')
  const [length, setLength] = useState(TWO_WEEKS)
  const wanted = words.trim() !== ''
  const days = useMemo(() => comingUp(street, today, length), [street, today, length])
  const found = useMemo(() => (wanted ? findIn(street, words, today) : null), [street, words, wanted, today])

  /** Found ones say which day it is; listed ones stand under it. */
  const row = (item: Listed, year = false) => {
    const on = year ? dayName(item.day, today) : ''
    if ('event' in item) {
      const over = item.day < today || (item.day === today && isOver(item.event, today, now))
      return <EventRow key={item.key} event={item.event} day={item.day} on={on} over={over} onOpen={() => onEvent(item.event, item.day)} />
    }
    if ('activity' in item) {
      return <ActivityRow key={item.key} activity={item.activity} on={on} onOpen={() => onActivity(item.activity)} />
    }
    if ('plan' in item) {
      const { text, at, actor } = item.plan
      return <PlanLine key={item.key} name={firstWords(text)} meta={joinLines(on, at ?? '')} by={agentName(actor)} onOpen={() => onPlan(item.plan)} />
    }
    const { task, done, day } = item
    const line = joinLines(on, taskLine(task, street.habits, day))
    return day === today ? (
      <TickableTask key={item.key} {...{ view, task, day, done, line }} onOpen={() => onTask(task)} />
    ) : (
      <ComingRow key={item.key} subject={task.subject} meta={line} done={done} by={agentName(task.actor)} onOpen={() => onTask(task)} />
    )
  }
  return (
    <>
      <input
        type="search"
        className="find"
        placeholder="Find anything by a word"
        aria-label="Find anything by a word"
        value={words}
        enterKeyHint="search"
        autoComplete="off"
        onChange={(event) => setWords(event.target.value)}
      />
      {found ? (
        <div className="found">
          {found.coming.length > 0 && (
            <Section of="calendar" icon="calendar" title="Coming">
              <ul className="card">{found.coming.map((item) => row(item, true))}</ul>
            </Section>
          )}
          {found.earlier.length > 0 && (
            <Section of="calendar" icon="calendar" title="Earlier">
              <ul className="card">{found.earlier.map((item) => row(item, true))}</ul>
            </Section>
          )}
          {found.coming.length + found.earlier.length === 0 && <p className="card nothing">Nothing has these words in it.</p>}
        </div>
      ) : (
        <>
          <div className="coming-days">
            {days.map(({ day, rows }) => (
              <Section key={day} of="home" icon="today" title={dayTitle(day, today)} note={dateName(day)}>
                <ul className="card">{rows.map((item) => row(item))}</ul>
              </Section>
            ))}
          </div>
          {days.length === 0 && <p className="card nothing">Nothing until {dateName(addDays(today, length - 1))}.</p>}
          <button type="button" className="dashed further" onClick={() => setLength(length + TWO_WEEKS)}>
            Show two more weeks
          </button>
        </>
      )}
    </>
  )
}

type LineProps = { name: string; meta: string; by: string; onOpen: () => void }
function PlanLine({ name, meta, by, onOpen }: LineProps) {
  return (
    <li className="meal of-food">
      <Icon name="food" size={20} />
      <button type="button" className="words" onClick={onOpen} aria-label={`Open ${name}`}>
        <span className="text">{name}</span>
        {(meta || by) && (
          <span className="meta">
            <By name={by} after={meta} />
          </span>
        )}
      </button>
    </li>
  )
}

/** 'Today', 'Friday', '12 December', '12 December 2027' */
function dayName(day: Day, today: Day): string {
  const title = dayTitle(day, today)
  return title === dateName(day) && day.slice(0, 4) !== today.slice(0, 4) ? `${title} ${day.slice(0, 4)}` : title
}
