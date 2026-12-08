import { Check, ChevronDown, LoaderCircle, Search } from 'lucide-react'
import { Popover } from 'radix-ui'
import { type KeyboardEvent, useMemo, useRef, useState } from 'react'
import { useChains, useSwitchChain } from 'wagmi'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import ChainIcon from './ChainIcon'
import { usePickedChain, useSelectedChain } from './selectedChain'

/** Moves focus between the search field and the options with the arrow keys */
const moveFocus = (event: KeyboardEvent<HTMLElement>, list: HTMLElement | null) => {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const options = [...(list?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
  if (options.length === 0) return
  event.preventDefault()
  const index = options.indexOf(document.activeElement as HTMLButtonElement)
  const next =
    event.key === 'ArrowDown'
      ? options[Math.min(index + 1, options.length - 1)]
      : index <= 0
        ? null
        : options[index - 1]
  if (next) next.focus()
  else
    (
      event.currentTarget.closest('[data-network-menu]')?.querySelector('input') as HTMLElement
    )?.focus()
}

/**
 * The connected wallet's network, with a searchable list to switch to another. Before
 * connecting, it picks the network to connect on
 */
const NetworkMenu = () => {
  const { chain, chainId, isConnected } = useSelectedChain()
  const pick = usePickedChain((state) => state.pick)
  const chains = useChains()
  const isUnsupported = isConnected && !chain
  const { switchChain, isPending, variables, error, reset } = useSwitchChain()
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLUListElement>(null)

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return chains
    return chains.filter(
      (option) => option.name.toLowerCase().includes(term) || String(option.id).startsWith(term),
    )
  }, [chains, query])

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (!open) {
      setQuery('')
      reset()
    }
  }

  const handleSelect = (id: number) => {
    if (id === chainId) {
      handleOpenChange(false)
      return
    }
    if (!isConnected) {
      pick(id)
      handleOpenChange(false)
      return
    }
    switchChain({ chainId: id }, { onSuccess: () => handleOpenChange(false) })
  }

  return (
    <Popover.Root open={isOpen} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        {/* Solid, so the page's background doesn't show through */}
        <Button
          type="button"
          variant={isUnsupported ? 'destructive' : 'secondary'}
          className={cn('h-11 text-[13px] font-normal', chain && 'gap-2.5 pl-2')}
        >
          {/* As big as the account's identicon beside it */}
          {chain && <ChainIcon chain={chain} className="size-7 text-xs" />}
          {chain ? chain.name : isUnsupported ? 'Unsupported network' : 'Network'}
          <ChevronDown className="transition-transform group-aria-expanded/button:rotate-180" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          data-network-menu
          align="start"
          sideOffset={6}
          collisionPadding={16}
          className="z-50 flex w-72 origin-(--radix-popover-content-transform-origin) flex-col overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-lg duration-100 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <label className="flex items-center gap-2 border-b border-border/70 px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && matches[0]) handleSelect(matches[0].id)
                else moveFocus(event, listRef.current)
              }}
              placeholder="Find a network"
              aria-label="Find a network"
              className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </label>
          <ul
            ref={listRef}
            aria-label="Networks"
            className="max-h-72 overflow-y-auto p-1"
            onKeyDown={(event) => moveFocus(event, listRef.current)}
          >
            {matches.map((option) => {
              const isCurrent = option.id === chainId
              const isSwitching = isPending && variables?.chainId === option.id
              return (
                <li key={option.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(option.id)}
                    disabled={isPending}
                    aria-current={isCurrent || undefined}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] outline-none hover:bg-accent focus-visible:bg-accent disabled:cursor-wait',
                      isCurrent && 'text-primary',
                    )}
                  >
                    <ChainIcon chain={option} />
                    <span className="min-w-0 flex-1 truncate">{option.name}</span>
                    {option.testnet && (
                      <span className="text-xs text-muted-foreground">Testnet</span>
                    )}
                    <span className="flex size-4 shrink-0 items-center justify-center">
                      {isSwitching ? (
                        <LoaderCircle className="size-3.5 animate-spin text-muted-foreground" />
                      ) : (
                        isCurrent && <Check className="size-4" />
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
            {matches.length === 0 && (
              <li className="px-2 py-6 text-center text-sm text-muted-foreground">
                No network matches “{query}”
              </li>
            )}
          </ul>
          {(isPending || error) && (
            <p
              role="status"
              className={cn(
                'border-t border-border/70 px-3 py-2 text-sm',
                error ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              {error
                ? ((error as { shortMessage?: string }).shortMessage ?? error.message)
                : 'Confirm the switch in your wallet…'}
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export default NetworkMenu
