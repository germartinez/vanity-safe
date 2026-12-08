import makeBlockie from 'ethereum-blockies-base64'
import { User } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { isAddress } from 'viem'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Input } from './ui/input'
import { cn } from '@/lib/utils'

/**
 * A text input for an Ethereum address, with the address's identicon in front
 * once it's a valid address
 */
const AddressInput = ({
  address,
  caption,
  icon = <User />,
  trailing,
  className,
  ...props
}: ComponentProps<typeof Input> & {
  /** The current value, for the identicon */
  address: string
  /** What the address is, when known; shown on a line above it */
  caption?: string
  /** Shown until the value is a valid address */
  icon?: ReactNode
  /** Something at the end of the field, e.g. a remove button */
  trailing?: ReactNode
}) => (
  <div className="relative">
    <Avatar className="pointer-events-none absolute top-1/2 left-2 size-7 -translate-y-1/2">
      {isAddress(address, { strict: false }) && <AvatarImage src={makeBlockie(address)} alt="" />}
      <AvatarFallback className="text-muted-foreground [&_svg]:size-4">{icon}</AvatarFallback>
    </Avatar>
    <Input
      placeholder="0x…"
      autoComplete="off"
      spellCheck={false}
      {...props}
      className={cn(
        'h-10 pl-11 normal-nums',
        caption && 'h-13 pt-5',
        trailing && 'pr-10',
        className,
      )}
    />
    {/* After the input so it draws on top of the input's background */}
    {caption && (
      <span className="pointer-events-none absolute top-2 right-3 left-11 truncate text-xs leading-none text-muted-foreground">
        {caption}
      </span>
    )}
    {trailing && <div className="absolute top-1/2 right-1.5 -translate-y-1/2">{trailing}</div>}
  </div>
)

export default AddressInput
