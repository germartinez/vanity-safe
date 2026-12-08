import type { ReactNode } from 'react'
import { Label } from './ui/label'

/**
 * A form row: the label, with an optional second line under it, on the left and the
 * control on the right. Stacks on narrow screens.
 */
const FieldRow = ({
  label,
  htmlFor,
  detail,
  children,
}: {
  label: string
  /** Omit when the control isn't a single labelable element */
  htmlFor?: string
  /** Second line under the label, e.g. a source link or a short explanation */
  detail?: ReactNode
  children: ReactNode
}) => (
  <div className="grid gap-2 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-start sm:gap-4">
    <div className="flex flex-col gap-0.5 sm:pt-1">
      <Label htmlFor={htmlFor}>{label}</Label>
      {detail && <div className="text-xs text-muted-foreground">{detail}</div>}
    </div>
    <div className="flex min-w-0 flex-col gap-2">{children}</div>
  </div>
)

export default FieldRow
