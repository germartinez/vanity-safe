import makeBlockie from 'ethereum-blockies-base64'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { type ReactNode, useId, useState } from 'react'
import { type Hex, isAddress } from 'viem'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import { type SafeConfig, encodeSafeSetup, resolveSafeConfig } from '@/safe/address'
import { type DecodedCall, decodeCall, initializerParts } from '@/safe/decode'
import { contractName } from '@/safe/versions'
import Collapsible from '@/components/Collapsible'
import Segmented from '@/components/Segmented'
import CopyButton from '@/components/CopyButton'

type View = 'decoded' | 'raw'

/**
 * Holds an element still on screen while the page changes height around it: opening one
 * address's parameters closes another's, and when that one is above, the page would
 * shift up by its height. The browser's own scroll anchoring picks some other element,
 * so it's off for the moment, and the scroll is corrected every frame instead
 */
const keepInPlace = (element: HTMLElement, durationMs = 450) => {
  const top = element.getBoundingClientRect().top
  const root = document.documentElement
  root.style.overflowAnchor = 'none'
  const until = performance.now() + durationMs
  const step = () => {
    const shift = element.getBoundingClientRect().top - top
    if (Math.abs(shift) >= 1) window.scrollBy(0, shift)
    if (performance.now() < until) requestAnimationFrame(step)
    else root.style.overflowAnchor = ''
  }
  requestAnimationFrame(step)
}

/**
 * An address the way the app shows one everywhere: identicon, then the contract's name
 * for a published Safe contract, and the address in full
 */
const AddressValue = ({ value, copyLabel }: { value: string; copyLabel: string }) => {
  const name = contractName(value)
  return (
    <div className="flex items-center gap-3">
      <Avatar className="size-7 shrink-0">
        <AvatarImage src={makeBlockie(value)} alt="" />
      </Avatar>
      <div className="min-w-0 flex-1">
        {name && <div className="text-xs text-muted-foreground">{name}</div>}
        <div className="text-[13px] break-all text-foreground normal-nums">
          {value}
          <CopyButton value={value} label={copyLabel} />
        </div>
      </div>
    </div>
  )
}

/**
 * One parameter and its value in full; addresses use AddressValue. The label sits on the
 * left when the list is wide enough for a whole address beside it, else on top
 */
const Field = ({
  label,
  value,
  shown,
  copy = true,
}: {
  label: string
  value: string
  /** Shown instead of the value, which is still what gets copied */
  shown?: ReactNode
  copy?: boolean
}) => {
  const copyLabel = `Copy ${label.toLowerCase()}`
  return (
    <div
      className={cn(
        'grid gap-1 px-3 py-2 @lg:grid-cols-[6.5rem_minmax(0,1fr)] @lg:gap-3',
        // A tall decoded value reads from its top, like the label
        shown ? '@lg:items-start' : '@lg:items-center',
      )}
    >
      <dt className="flex items-center gap-1.5 text-xs font-medium text-foreground">
        <span>{label}</span>
      </dt>
      <dd
        className={cn(
          'min-w-0 text-[13px] break-all text-foreground',
          // Hex reads as letters; counts line up
          value.startsWith('0x') ? 'normal-nums' : 'tabular-nums',
        )}
      >
        {shown ??
          (isAddress(value, { strict: false }) ? (
            <AddressValue value={value} copyLabel={copyLabel} />
          ) : (
            <>
              {value}
              {copy && <CopyButton value={value} label={copyLabel} />}
            </>
          ))}
      </dd>
    </div>
  )
}

/** Calldata read as its call: the function, then each argument, labelled the same way */
const DecodedData = ({ call }: { call: DecodedCall }) => (
  <div className="flex flex-col gap-2">
    <span>
      {call.name}({call.args.map((arg) => `${arg.type} ${arg.name}`).join(', ')})
    </span>
    <div className="flex flex-col gap-2 border-l border-border/70 pl-3">
      {call.args.flatMap((arg) => {
        const values = Array.isArray(arg.value) ? arg.value : [arg.value]
        return values.map((value, index) => {
          const label = values.length > 1 ? `${arg.name} ${index + 1}` : arg.name
          return (
            <div key={label}>
              <div className="text-xs font-medium text-foreground">{label}</div>
              <div className="mt-1">
                {isAddress(value, { strict: false }) ? (
                  <AddressValue value={value} copyLabel={`Copy ${label}`} />
                ) : (
                  value
                )}
              </div>
            </div>
          )
        })
      })}
    </div>
  </div>
)

/**
 * The initializer exactly as sent, each value it encodes in turn in the text color or
 * grey, with the value's name on hover. Four lines until opened in full
 */
const InitializerValue = ({ initializer }: { initializer: Hex }) => {
  const [isExpanded, setIsExpanded] = useState(false)
  const parts = initializerParts(initializer)
  const copy = <CopyButton value={initializer} label="Copy initializer" />
  return (
    <div className="flex flex-col items-start gap-1">
      <div className={cn('w-full normal-nums', !isExpanded && 'line-clamp-4')}>
        {/* While capped, the copy button floats at the end of the fourth line, after the
            dots: an empty float three lines tall pushes it down there, and the text
            wraps around it. Open, it follows the text like everywhere else */}
        {!isExpanded && (
          <>
            <span aria-hidden className="float-right h-[3lh] w-0" />
            <span className="float-right clear-right">{copy}</span>
          </>
        )}
        {parts
          ? parts.map((part, index) => (
              <span
                key={index}
                title={part.name}
                className={index % 2 === 0 ? 'text-foreground' : 'text-muted-foreground'}
              >
                {part.hex}
              </span>
            ))
          : initializer}
        {isExpanded && copy}
      </div>
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
        className="text-xs text-muted-foreground hover:text-foreground"
      >
        {isExpanded ? 'Show less' : 'Show all'}
      </button>
    </div>
  )
}

/** A box of related rows */
const Group = ({ children }: { children: ReactNode }) => (
  <section>
    <dl className="@container flex flex-col divide-y divide-border/70 rounded-lg border border-border/70">
      {children}
    </dl>
  </section>
)

/**
 * Everything that settles this address, collapsed until opened. Decoded: what it's made
 * of, in the order of the Safe's setup call. Raw: the one call that deploys it,
 * createProxyWithNonce(singleton, initializer, saltNonce) on the proxy factory
 */
const DeploymentDetails = ({
  nonce,
  config,
  isOpen,
  onOpenChange,
}: {
  nonce: number
  config: SafeConfig
  /** Set by the list, which keeps only one open at a time */
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) => {
  const [view, setView] = useState<View>('decoded')
  const id = useId()

  // Read back from the initializer itself, so this shows exactly what gets deployed
  const initializer = encodeSafeSetup(config)
  const setup = Object.fromEntries(
    (decodeCall(initializer)?.args ?? []).map((arg) => [arg.name, arg.value]),
  )
  const text = (name: string) => String(setup[name] ?? '')
  const owners = (setup.owners ?? []) as string[]
  const isMultiSigner = owners.length > 1
  const { factory, singleton } = resolveSafeConfig(config)
  const setupCall = decodeCall(text('data') as `0x${string}`)

  return (
    <div>
      {/* The switch sits right after the button, only while open */}
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={(event) => {
            keepInPlace(event.currentTarget)
            onOpenChange(!isOpen)
          }}
          aria-expanded={isOpen}
          aria-controls={id}
        >
          Deployment parameters
          <ChevronDown className={cn('transition-transform', isOpen && 'rotate-180')} />
        </Button>
        <div
          inert={!isOpen}
          className={cn(
            'flex transition-opacity duration-300',
            isOpen ? 'opacity-100' : 'invisible opacity-0',
          )}
        >
          <Segmented
            label="Show deployment parameters as"
            options={[
              { value: 'decoded', label: 'Decoded' },
              { value: 'raw', label: 'Raw' },
            ]}
            value={view}
            onChange={setView}
          />
        </div>
      </div>
      <Collapsible id={id} isOpen={isOpen} className="flex flex-col gap-3 pt-3">
        {view === 'decoded' ? (
          <>
            {/* How it's created: what createProxyWithNonce takes besides the initializer */}
            <Group>
              <Field label="Proxy factory" value={factory} />
              <Field label="Singleton" value={singleton} />
              <Field label="Salt nonce" value={String(nonce)} />
            </Group>
            {/* Who owns the Safe */}
            <Group>
              {owners.map((owner, index) => (
                <Field
                  key={owner}
                  label={isMultiSigner ? `Signer ${index + 1}` : 'Signer'}
                  value={owner}
                />
              ))}
              <Field
                label="Threshold"
                value={`${text('threshold')} of ${owners.length}`}
                copy={false}
              />
            </Group>
            <Group>
              <Field label="Setup call to" value={text('to')} />
              {/* Read as its call */}
              <Field
                label="Setup call data"
                value={text('data')}
                shown={setupCall && <DecodedData call={setupCall} />}
              />
            </Group>
            {/* Answers calls the Safe has no function for; set by its setup call, after the
                setup call itself */}
            <Group>
              <Field label="Fallback handler" value={text('fallbackHandler')} />
            </Group>
            {/* What the Safe pays whoever deploys it; always zero here, but part of the address */}
            <Group>
              <Field label="Payment receiver" value={text('paymentReceiver')} />
              <Field label="Payment token" value={text('paymentToken')} />
              <Field label="Payment" value={text('payment')} copy={false} />
            </Group>
          </>
        ) : (
          <>
            {/* The contract to call, the method, then its arguments */}
            <Group>
              <Field label="Proxy factory" value={factory} />
            </Group>
            <p className="text-[13px] text-foreground">
              createProxyWithNonce(address _singleton, bytes initializer, uint256 saltNonce)
            </p>
            <Group>
              <Field label="_singleton" value={singleton} />
              <Field
                label="initializer"
                value={initializer}
                shown={<InitializerValue initializer={initializer} />}
              />
              <Field label="saltNonce" value={String(nonce)} />
            </Group>
          </>
        )}
      </Collapsible>
    </div>
  )
}

export default DeploymentDetails
