import { App as Phone } from '@capacitor/app'
import { registerPlugin } from '@capacitor/core'
import { useEffect, useState } from 'react'
import { onPhone, SERVER } from '../app'

/** android/app/src/main/java/com/yalt8826/oikos/UpdaterPlugin.java */
const Updater = registerPlugin<{ install(options: { url: string }): Promise<void> }>('Updater')
const LOOK_AGAIN_MS = 10 * 60_000

type Newest = { code: number; version: string }

/** Says when a newer app is ready. The screens are part of the app, so it is the only way they change. */
export function NewVersion() {
  const newer = useNewerVersion()
  const [state, setState] = useState<'ready' | 'downloading' | 'failed'>('ready')
  if (!newer) return null

  const update = async () => {
    setState('downloading')
    try {
      await Updater.install({ url: `${SERVER}/api/app/oikos.apk` })
      setState('ready') // Android asks from here on; "Update" stays in case the user says no
    } catch {
      setState('failed')
    }
  }
  return (
    <section className="card new-version" aria-label="New version">
      <p role="status">
        {state === 'failed' ? "The download didn't work." : `A new version is ready: ${newer.version}`}
      </p>
      <button type="button" className="outlined" onClick={() => void update()} disabled={state === 'downloading'}>
        {state === 'downloading' ? 'Downloading' : state === 'failed' ? 'Try again' : 'Update'}
      </button>
    </section>
  )
}

function useNewerVersion(): Newest | null {
  const [newer, setNewer] = useState<Newest | null>(null)
  useEffect(() => {
    if (!onPhone) return
    let lookedAt = 0
    const look = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - lookedAt < LOOK_AGAIN_MS) return
      try {
        const response = await fetch(`${SERVER}/api/app`)
        if (!response.ok) return
        const newest = (await response.json()) as Newest | null
        lookedAt = Date.now()
        const { build } = await Phone.getInfo()
        setNewer(newest && newest.code > Number(build) ? newest : null)
      } catch {
        // No connection: it looks again the next time the app is opened.
      }
    }
    const onVisible = () => void look()
    onVisible()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])
  return newer
}
