import { cn } from '@/lib/utils'

export type SegmentedOption<T extends string> = {
  value: T
  label: string
  disabled?: boolean
  /** Why it's disabled, on hover */
  title?: string
}

/**
 * A small switch between a few choices, the same everywhere (GPU or CPU, Decoded or
 * Raw): 28px tall, the chosen one filled grey. Grey, not the accent: picking a view or
 * an engine is a choice, not an action
 */
const Segmented = <T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  /** What is being chosen, for screen readers */
  label: string
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
}) => (
  <div
    role="radiogroup"
    aria-label={label}
    className="inline-flex h-7 shrink-0 rounded-lg border border-border/70 p-0.5"
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        role="radio"
        aria-checked={value === option.value}
        disabled={disabled || option.disabled}
        title={option.title}
        onClick={() => onChange(option.value)}
        className={cn(
          'flex items-center rounded-md px-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40',
          value === option.value
            ? 'bg-muted text-foreground'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
)

export default Segmented
