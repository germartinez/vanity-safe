import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

const GlassCard = ({
  title,
  leading,
  actions,
  className,
  children,
  ...props
}: ComponentProps<'section'> & {
  title: string
  /** A control shown before the title, such as Back */
  leading?: ReactNode
  /** Controls shown at the end of the title row */
  actions?: ReactNode
}) => (
  <section
    aria-label={title}
    className={cn(
      'glass-card relative flex min-w-0 flex-1 flex-col gap-6 rounded-xl p-6',
      className,
    )}
    {...props}
  >
    {/* Wraps on narrow cards: the controls drop below the title instead of squeezing it */}
    <header className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="flex items-center gap-3">
        {leading}
        <h2 className="text-lg font-semibold tracking-tight whitespace-nowrap">{title}</h2>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
    {children}
  </section>
)

export default GlassCard
