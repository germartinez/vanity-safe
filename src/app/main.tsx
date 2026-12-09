import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// The page opens with the cards rising into place under the title, so it always starts
// at the top: no restoring the previous scroll position after a reload, which would end
// the animation with the first card above the screen when the page is long
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
window.scrollTo(0, 0)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
