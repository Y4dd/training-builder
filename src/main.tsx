import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css' // first, so each screen's own rules win
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
