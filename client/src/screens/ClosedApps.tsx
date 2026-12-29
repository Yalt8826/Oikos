import { useEffect, useMemo, useRef, useState } from 'react'
import { useLockState } from '../lock/keep'
import { Lock, type AnApp, type ClosedApp, type Now } from '../lock/plugin'
import { Field } from '../parts/Form'
import { Header } from '../parts/Header'
import { Section } from '../parts/Section'
import { timeOf } from './words'
import './ClosedApps.css'

type Props = { onBack: () => void; backTo: string }

/** Which apps are closed during a session. While one goes on nothing can be changed here. */
export function ClosedApps({ onBack, backTo }: Props) {
  const [state, look] = useLockState()
  const [all, setAll] = useState<AnApp[] | null>(null)
  useEffect(() => void Lock.apps().then(({ apps }) => setAll(apps.sort((a, b) => a.name.localeCompare(b.name)))), [])
  const [trouble, setTrouble] = useState('')
  const picker = useRef<HTMLDialogElement>(null)
  const [picks, setPicks] = useState(0)

  if (!state) return null
  const { allowed, apps, now } = state
  const choose = (apps: ClosedApp[]) => {
    setTrouble('')
    void Lock.choose({ apps: apps.map(({ id, name }) => ({ id, name })) })
      .catch(() => setTrouble('This can only be changed when no session is running.'))
      .finally(look)
  }
  const iconOf = (id: string) => all?.find((app) => app.id === id)?.icon

  return (
    <main className="screen closed-apps">
      <Header of="home" title="Closed apps" note={apps.length > 0 ? countOf(apps.length) : ''} onBack={onBack} backTo={backTo} />
      {!allowed && <Allowing />}
      <Section of="home" icon="lock" title="While you work">
        {now && (
          <p className="card closed-now" role="status">
            {whyShut(now)}
          </p>
        )}
        {apps.length > 0 ? (
          <ul className="card apps">
            {apps.map((app) => (
              <li key={app.id}>
                <Picture name={app.name} icon={iconOf(app.id)} />
                <span>{app.name}</span>
                <button
                  type="button"
                  className="outlined"
                  disabled={now !== null}
                  aria-label={`Take ${app.name} off the list`}
                  onClick={() => choose(apps.filter(({ id }) => id !== app.id))}
                >
                  Take off
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card nothing">Add the apps that take you away from your work.</p>
        )}
        <button
          type="button"
          className="dashed"
          disabled={now !== null}
          onClick={() => {
            setPicks(picks + 1)
            picker.current?.showModal()
          }}
        >
          Add an app
        </button>
        {trouble && (
          <p className="hint" role="alert">
            {trouble}
          </p>
        )}
      </Section>
      <Section of="home" icon="today" title="When they are closed">
        <dl className="card facts">
          <div>
            <dt>In a session</dt>
            <dd>closed</dd>
          </div>
          <div>
            <dt>In a break</dt>
            <dd>open</dd>
          </div>
          <div>
            <dt>After you stop</dt>
            <dd>closed for 10 min</dd>
          </div>
          <div>
            <dt>Android's Settings</dt>
            <dd>closed until all rounds are over</dd>
          </div>
        </dl>
      </Section>
      <dialog ref={picker} className="picker" aria-label="Add an app">
        <Picker
          key={picks}
          apps={all?.filter(({ id }) => !apps.some((app) => app.id === id)) ?? null}
          onPick={(app) => {
            picker.current?.close()
            choose([...apps, app])
          }}
          onClose={() => picker.current?.close()}
        />
      </dialog>
    </main>
  )
}

const countOf = (many: number) => (many === 1 ? '1 app' : `${many} apps`)

function whyShut({ why, ends }: Now): string {
  if (ends === null) return 'A session is running. You can change this 10 minutes after you stop it.'
  const then = `You can change this from ${timeOf(new Date(ends))}.`
  return why === 'stopped' ? `You have just stopped working. ${then}` : `A pomodoro is running. ${then}`
}

/** What Android asks for, and how to get past the hurdle it puts before apps like this one. */
function Allowing() {
  return (
    <Section of="home" icon="settings" title="First, allow it">
      <div className="card allowing">
        <p>
          Android has to tell OIKOS which app is open. It calls this Accessibility. OIKOS hears the name of the app and nothing of
          what is on the screen.
        </p>
        <button type="button" className="outlined" onClick={() => void Lock.allow()}>
          Open Accessibility
        </button>
        <p>
          If Android says "Restricted setting", open App info, tap the three dots at the top and choose "Allow restricted
          settings". Then try again.
        </p>
        <button type="button" className="outlined" onClick={() => void Lock.info()}>
          Open App info
        </button>
      </div>
    </Section>
  )
}

function Picture({ name, icon }: { name: string; icon: string | undefined }) {
  return icon ? (
    <img className="app-picture" src={icon} alt="" width={36} height={36} />
  ) : (
    <span className="app-picture" aria-hidden="true">
      {name.charAt(0)}
    </span>
  )
}

type PickerProps = { apps: AnApp[] | null; onPick: (app: AnApp) => void; onClose: () => void }
function Picker({ apps, onPick, onClose }: PickerProps) {
  const [words, setWords] = useState('')
  const found = useMemo(() => {
    const wanted = words.trim().toLowerCase()
    return apps?.filter(({ name }) => name.toLowerCase().includes(wanted))
  }, [apps, words])
  return (
    <>
      <div className="find">
        <Field label="Add an app" placeholder="Find it by name" autoComplete="off" value={words} onChange={setWords} />
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      {!found ? (
        <p className="nothing">Looking at what is on this phone.</p>
      ) : found.length === 0 ? (
        <p className="nothing">No app has that in its name.</p>
      ) : (
        <ul>
          {found.map((app) => (
            <li key={app.id}>
              <button type="button" onClick={() => onPick(app)}>
                <Picture {...app} />
                {app.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
