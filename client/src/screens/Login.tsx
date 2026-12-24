import { useState } from 'react'
import { store } from '../app'
import { Field } from '../parts/Form'
import { GreekKey } from '../parts/GreekKey'
import { Icon } from '../parts/Icon'
import './Login.css'

const PAGES = ['calendar', 'tasks', 'habits', 'food', 'notes'] as const

export function Login() {
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const comeIn = async () => {
    setBusy(true)
    setProblem('')
    try {
      await store.signIn(name, password)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  return (
    <main className="login of-home">
      <h1>Oikos</h1>
      <p className="pages" aria-hidden="true">
        {PAGES.map((page) => (
          <span key={page} className={`of-${page}`}>
            <Icon name={page} size={26} />
          </span>
        ))}
      </p>
      <GreekKey of="home" />
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void comeIn()
        }}
      >
        <Field
          label="Name"
          value={name}
          onChange={setName}
          autoComplete="username"
          autoCapitalize="words"
          enterKeyHint="next"
          required
        />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          enterKeyHint="go"
          required
        />
        <button type="submit" disabled={busy}>
          Come in
        </button>
        <p role="alert">{problem && `${problem} Try again.`.replace('minutes. Try again.', 'minutes.')}</p>
      </form>
    </main>
  )
}
