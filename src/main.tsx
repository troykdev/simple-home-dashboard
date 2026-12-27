import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/theme.css'
import App from './App.tsx'
import { initTouchMode } from './design/touchMode'

// Before the first render, so a panel never paints a frame at mouse-sized targets.
initTouchMode()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
