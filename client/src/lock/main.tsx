import '@fontsource-variable/fraunces/opsz.css'
import '@fontsource-variable/source-sans-3/wght.css'
import '@fontsource/ibm-plex-mono/600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../tokens.css'
import '../base.css'
import { LockPage } from './LockPage'

const root = document.getElementById('root')
if (!root) throw new Error('lock.html has no #root')
createRoot(root).render(
  <StrictMode>
    <LockPage />
  </StrictMode>,
)
