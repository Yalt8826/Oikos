import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building } from '../lit/Building'
import { lookOf } from '../lit/kit'
import { Kiosk } from '../lit/Kiosk'
import { Sheet } from '../lit/Sheet'
import { HABITS, MONTHS } from './sample'
import './HabitsTrial.css'

const WEDNESDAY = 2
const PLACES = [
  ['Today', '1 of 4 done'],
  ['Habits', 'You are here'],
  ['Food', '1 being estimated'],
  ['Notes', '1 waiting to sync'],
] as const

const buzz = (style: ImpactStyle) => {
  if (Capacitor.isNativePlatform()) void Haptics.impact({ style })
}

/** Phase 0 test of motion on the phone: real parts, made-up data, nothing saved. */
export function HabitsTrial() {
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set(['gym']))
  const [open, setOpen] = useState(false)

  const toggle = useCallback((id: string) => {
    buzz(ImpactStyle.Light)
    setDone((before) => {
      const after = new Set(before)
      if (!after.delete(id)) after.add(id)
      return after
    })
  }, [])
  const ticks = useMemo(() => new Map(HABITS.map(({ id }) => [id, () => toggle(id)])), [toggle])
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const listening = App.addListener('backButton', () => {
      if (open) setOpen(false)
      else void App.minimizeApp()
    })
    return () => void listening.then((listener) => listener.remove())
  }, [open])

  const next = HABITS.find(({ id }) => !done.has(id))
  const looks = useMemo(() => HABITS.map(({ position }) => lookOf(position)), [])

  return (
    <>
      <main className="habits" inert={open}>
        <Skyline />
        <header>
          <h1>Habits</h1>
          <p>
            {done.size} of {HABITS.length} lit
          </p>
        </header>
        {HABITS.map(({ id, name, status, weeks, position }) => (
          <div className="plot" key={id}>
            <Building
              name={name}
              status={status}
              look={looks[position] ?? lookOf(position)}
              weeks={weeks}
              weekday={WEDNESDAY}
              months={MONTHS}
              light={done.has(id) ? 'done' : 'open'}
              onTick={ticks.get(id) ?? close}
              onEdit={close}
            />
          </div>
        ))}
      </main>
      <Kiosk
        label={next ? `Tick ${next.name}` : 'All lit'}
        disabled={!next}
        onTap={() => next && toggle(next.id)}
        onHold={() => {
          buzz(ImpactStyle.Medium)
          setOpen(true)
        }}
      />
      <Sheet open={open} label="Switch screens" onClose={close}>
        <ul className="places">
          {PLACES.map(([place, line]) => (
            <li key={place}>
              <button type="button" onClick={close} aria-current={place === 'Habits' ? 'page' : undefined}>
                <span>{place}</span>
                <small>{line}</small>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="close" onClick={close}>
          Close
        </button>
      </Sheet>
    </>
  )
}

function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 390 86" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 86V26H34V8H70V42H112V18H120V-8H124V18H150V66H196V36H244V14H290V46H322V0H362V30H390V86z" />
    </svg>
  )
}
