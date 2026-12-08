import { type ReactNode, useState } from 'react'
import { cn } from '@/lib/utils'

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A section that grows and shrinks smoothly to its content's height. The content stays
 * mounted while closed (form fields inside are still validated), but can't be seen,
 * focused or read out.
 */
const Collapsible = ({
  isOpen,
  growIn = false,
  id,
  className,
  children,
}: {
  isOpen: boolean
  /** Grows open from nothing when it first appears, e.g. a row just added */
  growIn?: boolean
  id?: string
  /** For the content, e.g. its layout and the space above it */
  className?: string
  children: ReactNode
}) => {
  // Clipped only while it moves or is closed; once open, nothing is cut off, focus
  // rings at its edges included
  const [settledOpen, setSettledOpen] = useState(isOpen && !growIn)
  const [wasOpen, setWasOpen] = useState(isOpen)
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen)
    // Without a transition there's no end to wait for
    setSettledOpen(isOpen && prefersReducedMotion())
  }

  return (
    <div
      id={id}
      inert={!isOpen}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && event.propertyName === 'grid-template-rows') {
          setSettledOpen(isOpen)
        }
      }}
      // Visibility switches at the end when closing, so the content is seen while it shrinks
      className={cn(
        // One column that can shrink below its content, so long text inside truncates or
        // wraps instead of pushing out past the card
        'grid grid-cols-[minmax(0,1fr)] transition-[grid-template-rows,visibility] duration-300 ease-out motion-reduce:transition-none',
        isOpen ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]',
        growIn && 'starting:grid-rows-[0fr]',
      )}
    >
      {/* A little wider than the content, so focus rings at its sides aren't cut off
          while it moves */}
      <div className={cn('-mx-1 min-h-0 px-1', !settledOpen && 'overflow-hidden')}>
        <div className={className}>{children}</div>
      </div>
    </div>
  )
}

export default Collapsible
