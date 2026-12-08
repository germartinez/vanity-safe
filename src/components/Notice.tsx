import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A short message about something happening, e.g. a link that was opened or a deployment */
const Notice = ({
  tone = 'info',
  isNew = true,
  onDismiss,
  children,
}: {
  tone?: 'info' | 'error'
  /** Flashes in; off for something that was already there, e.g. after a reload */
  isNew?: boolean
  /** Shows a close button; leave out when it goes away on its own */
  onDismiss?: () => void
  children: ReactNode
}) => (
  <div
    role={tone === 'error' ? 'alert' : 'status'}
    className={cn(
      // Marked like the latest generated address: a tint and ring, flashing in. On the card
      // color, so the background's dots don't show through
      'flex items-start gap-3 rounded-lg px-5 py-4 text-sm leading-relaxed ring-1',
      isNew && 'motion-safe:animate-found-flash',
      tone === 'error'
        ? 'bg-[color-mix(in_oklab,var(--destructive)_7%,var(--card))] text-destructive ring-destructive/30'
        : 'bg-[color-mix(in_oklab,var(--primary)_7%,var(--card))] text-foreground ring-primary/30',
    )}
  >
    <div className="min-w-0 flex-1">{children}</div>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="-m-1 shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" />
      </button>
    )}
  </div>
)

export default Notice
