import { cn } from '@/lib/utils'

/** One figure in a row of stats, like Generated, Speed and Time; used by Generate and Speed test */
const Stat = ({
  label,
  value,
  unit,
  className,
}: {
  label: string
  value: string
  /** A short unit after the value, e.g. addr/s */
  unit?: string
  className?: string
}) => (
  <div className={cn('flex min-w-0 flex-col gap-1 border-border/70 p-3 sm:p-4', className)}>
    <dt className="truncate text-xs text-muted-foreground">{label}</dt>
    {/* The unit goes under the value when the tile is too narrow for both */}
    <dd className="flex flex-wrap items-baseline gap-x-1 text-lg font-light tracking-tight sm:text-2xl">
      <span className="min-w-0 truncate">{value}</span>
      {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
    </dd>
  </div>
)

export default Stat
