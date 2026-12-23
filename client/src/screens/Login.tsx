import { useState } from 'react'
import { store } from '../app'
import './Login.css'

/** Your own front door. Its two panels are the two fields. */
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
    <main className="login">
      <form
        className="door"
        onSubmit={(event) => {
          event.preventDefault()
          void comeIn()
        }}
      >
        <Door />
        <h1>Oikos</h1>
        <div className="panel first">
          <label htmlFor="name">Name</label>
          <input
            id="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="username"
            autoCapitalize="words"
            enterKeyHint="next"
            required
          />
        </div>
        <div className="panel second">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            enterKeyHint="go"
            required
          />
        </div>
        <button type="submit" disabled={busy}>
          Come in
        </button>
        <p role="alert">{problem && `${problem} Try again.`.replace('minutes. Try again.', 'minutes.')}</p>
      </form>
    </main>
  )
}

const LAMPS = [26, 364]

function Door() {
  return (
    <svg viewBox="0 0 390 844" aria-hidden="true">
      {LAMPS.map((x) => (
        <g key={x}>
          <circle cx={x} cy="236" r="92" fill="var(--halo)" />
          <circle cx={x} cy="236" r="52" fill="var(--halo-near)" />
          <path d={`M${x - 12} 222h24l-4 32h-16z`} fill="var(--light)" />
          <path d={`M${x - 15} 222l15-16 15 16zM${x - 10} 254h20v6h-20z`} fill="var(--iron)" />
        </g>
      ))}
      <path d="M48 780V150C48 84 112 44 195 44s147 40 147 106v630z" fill="var(--door-frame)" />
      <path d="M62 780V152c0-58 58-94 133-94s133 36 133 94v628z" fill="var(--iron)" />
      <path d="M70 176v-24c0-54 56-86 125-86s125 32 125 86v24z" fill="var(--light)" />
      <path d="M70 188h250v592H70z" fill="var(--door)" />
      <path d="M70 188h250v5H70z" fill="var(--awning)" />
      <path d="M88 214h214v116H88zM88 346h214v116H88zM88 578h214v180H88z" fill="var(--door-panel)" />
      <path d="M88 214h214v4H88zM88 346h214v4H88zM88 578h214v4H88z" fill="var(--door-edge)" />
      <circle cx="311" cy="562" r="7.5" fill="var(--light)" />
      <path d="M28 780h334v20H28z" fill="var(--step)" />
      <path d="M-600 800h1600v44H-600z" fill="var(--pavement)" />
    </svg>
  )
}
