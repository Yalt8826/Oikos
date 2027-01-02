import { useEffect, useState } from 'react'
import { useNow } from '../parts/Elapsed'
import { SheetActions, Stepper } from '../parts/Form'
import { Icon } from '../parts/Icon'
import { SubtaskPicker } from '../parts/SubtaskPicker'
import { Focus } from '../rounds'
import { timeOf } from '../screens/words'
import type { Subtask, Task } from '../street/ops'
import type { Plan } from '../street/pomodoro'
import { spell } from '../street/sessions'
import './NewSessionSheet.css'

type Props = {
  task: Task
  subtasks: readonly Subtask[]
  /** The step whose page this was opened from. */
  subtask: string | null
  /** The plan is null for a session that runs until it is stopped. */
  onStart: (plan: Plan | null, subtask: string | null) => void
  onClose: () => void
}

type Choice = Plan & { inRounds: boolean }
const FIRST: Choice = { inRounds: false, focus: 25, rest: 5, rounds: 4 }
const LIMITS = { focus: 600, rest: 120, rounds: 20 }
const KEPT = 'new-session'

/** What was chosen last on this device. */
function lastChoice(): Choice {
  try {
    const { inRounds, ...kept } = JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Partial<Choice>
    const fits = (name: keyof Plan) => {
      const value = kept[name]
      return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= LIMITS[name] ? Number(value) : FIRST[name]
    }
    return { inRounds: inRounds === true, focus: fits('focus'), rest: fits('rest'), rounds: fits('rounds') }
  } catch {
    return FIRST
  }
}

export function NewSessionSheet({ task, subtasks, subtask, onStart, onClose }: Props) {
  const [choice, setChoice] = useState(lastChoice)
  const [step, setStep] = useState(subtask)
  const { inRounds, focus, rest, rounds } = choice
  const now = useNow(inRounds)
  const [silent, setSilent] = useState(false)
  useEffect(() => {
    void Focus.check().then(({ allowed }) => setSilent(allowed === 'denied'))
  }, [])
  const set = (change: Partial<Choice>) => setChoice({ ...choice, ...change })
  const work = focus * rounds
  const all = work + rest * (rounds - 1)

  return (
    <form
      className="new-session"
      onSubmit={(event) => {
        event.preventDefault()
        localStorage.setItem(KEPT, JSON.stringify(choice))
        onStart(inRounds ? { focus, rest, rounds } : null, step)
      }}
    >
      <h2>New session</h2>
      <p className="hint">{task.subject}</p>
      <div className="kinds" role="group" aria-label="Kind of session">
        <button type="button" aria-pressed={!inRounds} onClick={() => set({ inRounds: false })}>
          <Icon name="session" />
          Normal <small>Runs until you stop it</small>
        </button>
        <button type="button" aria-pressed={inRounds} onClick={() => set({ inRounds: true })}>
          <Icon name="pomodoro" />
          Pomodoro <small>Rounds with breaks</small>
        </button>
      </div>
      {inRounds && (
        <div className="steppers">
          <Stepper label="Focus, minutes" value={focus} by={5} max={LIMITS.focus} onChange={(focus) => set({ focus })} />
          <Stepper label="Break, minutes" value={rest} max={LIMITS.rest} onChange={(rest) => set({ rest })} />
          <Stepper label="Rounds" value={rounds} max={LIMITS.rounds} onChange={(rounds) => set({ rounds })} />
        </div>
      )}
      <SubtaskPicker subtasks={subtasks} chosen={step} onChoose={setStep} />
      <p className="hint">
        {!inRounds
          ? 'The time counts up. You stop it when you are done.'
          : rounds === 1
            ? `${spell(work * 60)} of work. Home at ${timeOf(new Date(now + all * 60_000))}.`
            : `${spell(work * 60)} of work in ${spell(all * 60)}. Home at ${timeOf(new Date(now + all * 60_000))}.`}
      </p>
      {inRounds && silent && (
        <p className="hint">
          Notifications are off for OIKOS, so nothing tells you when a round is over while you look elsewhere. They can be
          turned on in the settings of this device.
        </p>
      )}
      <SheetActions
        quiet={
          <button type="button" onClick={onClose}>
            Close
          </button>
        }
        main={
          <button type="submit" data-autofocus>
            Start
          </button>
        }
      />
    </form>
  )
}
