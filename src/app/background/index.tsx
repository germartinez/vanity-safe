import { DotField } from './patterns'

/** The page's background, behind everything */
const Background = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
    {/* Stays put on load; only the cards rise into place */}
    <DotField />
  </div>
)

export default Background
