import { Minus, Plus } from 'lucide-react'
import type { Ref } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * A whole number between min and max, with − and + on either side. The middle is a
 * plain number field: type a value, or use the arrow keys.
 */
const NumberStepper = ({
  id,
  name,
  value,
  min,
  max,
  onChange,
  onBlur,
  disabled,
  invalid,
  label,
  ref,
}: {
  id?: string
  name?: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  onBlur?: () => void
  disabled?: boolean
  invalid?: boolean
  /** What the number is, for the buttons' labels, e.g. "threshold" */
  label: string
  ref?: Ref<HTMLInputElement>
}) => {
  const clamp = (next: number) => Math.min(max, Math.max(min, Math.round(next)))
  return (
    <div
      className={cn(
        'flex h-10 w-fit items-center rounded-lg bg-muted dark:bg-input/30',
        invalid && 'ring-[1.5px] ring-destructive/60 ring-inset',
        disabled && 'opacity-50',
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="ml-1.5 text-muted-foreground"
        onClick={() => onChange(clamp(value - 1))}
        disabled={disabled || value <= min}
        aria-label={`Lower the ${label}`}
      >
        <Minus />
      </Button>
      <input
        ref={ref}
        id={id}
        name={name}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={value}
        // Kept as typed while editing; out-of-range values are pulled back on leaving
        onChange={(event) => {
          const next = event.target.valueAsNumber
          if (!Number.isNaN(next)) onChange(Math.round(next))
        }}
        onBlur={() => {
          if (value !== clamp(value)) onChange(clamp(value))
          onBlur?.()
        }}
        disabled={disabled}
        aria-invalid={invalid}
        className="h-full w-10 [appearance:textfield] bg-transparent text-center text-sm outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="mr-1.5 text-muted-foreground"
        onClick={() => onChange(clamp(value + 1))}
        disabled={disabled || value >= max}
        aria-label={`Raise the ${label}`}
      >
        <Plus />
      </Button>
    </div>
  )
}

export default NumberStepper
