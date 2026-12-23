import '@fontsource-variable/sofia-sans-condensed/wght.css'
import '@fontsource-variable/sofia-sans/wght.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './tokens.css'
import './base.css'
import { HabitsTrial } from './trial/HabitsTrial'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root')
createRoot(root).render(
  <StrictMode>
    <HabitsTrial />
  </StrictMode>,
)
