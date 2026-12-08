import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import makeBlockie from 'ethereum-blockies-base64'
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { type ReactNode, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import type { Address } from 'viem'
import { type Finding, useFindingsStore } from '@/stores/findingsStore'
import { formatTook, formatWhen } from '@/lib/format'
import { resultLink, toSharedResult } from '@/account/share'
import { pageItems } from '@/lib/pagination'
import type { DeployStatus } from '@/wallet'
import GlassCard from '@/components/GlassCard'
import CopyButton from '@/components/CopyButton'
import DeploymentDetails from './DeploymentDetails'
import LinkShare from '@/components/LinkShare'

// Wallet code (RainbowKit, wagmi) is large, so it loads after the page first shows
const loadWallet = () => import('@/wallet')
const DeployPanel = lazy(() => loadWallet().then((m) => ({ default: m.DeployPanel })))
const ConnectHint = lazy(() => loadWallet().then((m) => ({ default: m.ConnectHint })))

/** Holds the Deploy button's place while the wallet code loads */
const DeployPlaceholder = () => (
  <Button type="button" size="sm" disabled className="h-8">
    Deploy
  </Button>
)

/**
 * The current time, refreshed often enough for "Generated …" to stay right: every second
 * while the newest find is under a minute old, every 10 s within the hour, then each minute
 */
const useNow = (newest?: number) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const age = newest === undefined ? Infinity : Date.now() - newest
    const delay = age < 60_000 ? 1000 : age < 3_600_000 ? 10_000 : 60_000
    const timer = window.setTimeout(() => setNow(Date.now()), delay)
    return () => window.clearTimeout(timer)
  }, [now, newest])
  return now
}

/** The address with the searched prefix and suffix picked out */
const HighlightedAddress = ({
  address,
  prefix,
  suffix,
}: {
  address: string
  prefix: string
  suffix: string
}) => {
  const hex = address.slice(2)
  const start = prefix.replace(/^0x/, '').length
  const end = hex.length - suffix.length
  const match = 'bg-transparent font-semibold text-primary'
  return (
    <span className="break-all text-foreground normal-nums">
      0x
      {start > 0 && <mark className={match}>{hex.slice(0, start)}</mark>}
      <span>{hex.slice(start, end)}</span>
      {suffix.length > 0 && <mark className={match}>{hex.slice(end)}</mark>}
    </span>
  )
}

const FindingItem = ({
  finding,
  isLatest,
  isHidden,
  isFirstOnPage,
  isLastOnPage,
  now,
  hasLine,
  isDeploying,
  isOpen,
  onOpenChange,
  onDelete,
  onDeployStatus,
}: {
  finding: Finding
  /** The wallet code has loaded and its providers are above */
  /** Found in this visit's latest search */
  isLatest: boolean
  /** On another page: kept mounted so a running deploy keeps its state */
  isHidden: boolean
  /** The page's first and last rows drop their outer padding; the card's spacing covers it */
  isFirstOnPage: boolean
  isLastOnPage: boolean
  /** The list's shared clock, for the relative found time */
  now: number
  /** Draw the dividing line above this row */
  hasLine: boolean
  isDeploying: boolean
  /** Its deployment parameters are showing; one row's at a time */
  isOpen: boolean
  onOpenChange: (address: string, isOpen: boolean) => void
  onDelete: () => void
  onDeployStatus: (address: string, status: DeployStatus) => void
}) => {
  const handleDeployStatus = useCallback(
    (status: DeployStatus) => onDeployStatus(finding.address, status),
    [onDeployStatus, finding.address],
  )
  const handleOpenChange = (next: boolean) => onOpenChange(finding.address, next)

  /** The address row with Deploy inline, then any deploy status and the parameters */
  const renderBody = (deploy: ReactNode, status: ReactNode) => (
    <div className="relative flex min-w-0 flex-1 flex-col gap-3">
      {/* The address a search just found: a tinted panel that flashes as it arrives */}
      {isLatest && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-4 -z-10 rounded-lg bg-primary/[0.07] ring-1 ring-primary/30 motion-safe:animate-found-flash"
        />
      )}
      {/* Identicon beside the address and date: two 16px lines, the identicon's 32px,
          so the address sits on its top edge and the date on its bottom edge */}
      <div className="flex items-center gap-4">
        <Avatar className="size-8 shrink-0">
          <AvatarImage src={makeBlockie(finding.address)} alt="" />
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm leading-4">
            <HighlightedAddress
              address={finding.address}
              prefix={finding.prefix}
              suffix={finding.suffix}
            />
            <CopyButton value={finding.address} label="Copy address" />
          </span>
          <span className="text-[13px] leading-4 text-muted-foreground">
            Generated {formatWhen(finding.foundAt, now)}
            {finding.searchMs !== undefined && ` ${formatTook(finding.searchMs)}`}
          </span>
        </div>
        <div className="-mr-1.5 flex shrink-0 items-center gap-1">
          <div className="mr-1 hidden @xl:flex">{deploy}</div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground hover:text-destructive"
            onClick={onDelete}
            disabled={isDeploying}
            aria-label="Delete this address"
            title={isDeploying ? 'Deploying, can be deleted when done' : 'Delete this address'}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      {/* Everything below lines up with the address: 32px identicon + 16px gap */}
      <div className="flex flex-col gap-3 pl-12 empty:hidden">
        {/* Narrow cards: Deploy on its own line, so the address keeps its line */}
        <div className="flex @xl:hidden">{deploy}</div>
        {status}
        <DeploymentDetails
          nonce={finding.nonce}
          config={finding.config}
          isOpen={isOpen}
          onOpenChange={handleOpenChange}
        />
        {/* Generated for another device: the link that takes it back there */}
        {finding.isForInvite && (
          <LinkShare
            title="Send the result back"
            description={
              <>
                Scan the code or open the link on the device that sent you the invite to share the
                address found and its deployment parameters.
              </>
            }
            link={resultLink(toSharedResult(finding))}
          />
        )}
      </div>
    </div>
  )

  return (
    <li
      hidden={isHidden}
      className={cn(
        // 20px either side of a line; the card's own spacing covers the ends
        'relative flex min-w-0 scroll-mt-6 py-5',
        // The highlight's panel reaches 16px past the row, so a highlighted first or last
        // row keeps that room instead of pushing its panel against the header or pages
        isFirstOnPage && (isLatest ? 'pt-4' : 'pt-0'),
        isLastOnPage && (isLatest ? 'pb-4' : 'pb-0'),
        // A line above the row, starting where the text starts; none next to the highlight,
        // whose panel already sets it apart
        hasLine &&
          'after:absolute after:top-0 after:right-0 after:left-12 after:h-px after:bg-border/70',
      )}
    >
      <Suspense fallback={renderBody(<DeployPlaceholder />, null)}>
        <DeployPanel
          address={finding.address as Address}
          nonce={finding.nonce}
          config={finding.config}
          deployments={finding.deployments}
          onStatusChange={handleDeployStatus}
          render={({ action, status }) => renderBody(action, status)}
        />
      </Suspense>
    </li>
  )
}

/** Addresses per page; each row is tall, with Deploy and its parameters */
const PAGE_SIZE = 10

const GeneratedAccounts = () => {
  const findings = useFindingsStore((state) => state.findings)
  const remove = useFindingsStore((state) => state.remove)
  const latestAddress = useFindingsStore((state) => state.latestAddress)
  // Findings are newest first
  const now = useNow(findings[0]?.foundAt)
  // Entries with a deploy in flight can't be deleted, or its progress would be lost
  const [deploying, setDeploying] = useState<ReadonlySet<string>>(new Set())
  const handleDeployStatus = useCallback((address: string, status: DeployStatus) => {
    setDeploying((current) => {
      if ((status === 'running') === current.has(address)) return current
      const next = new Set(current)
      if (status === 'running') next.add(address)
      else next.delete(address)
      return next
    })
  }, [])

  // The address whose deployment parameters are showing: opening one closes the other
  const [openAddress, setOpenAddress] = useState<string>()
  const handleOpenChange = useCallback((address: string, isOpen: boolean) => {
    setOpenAddress((current) => (isOpen ? address : current === address ? undefined : current))
  }, [])

  // The page, and the newest find it was chosen with: a new find goes back to page 1,
  // where it is (newest first), without an effect
  const [pageState, setPageState] = useState<{ page: number; latest?: string }>({ page: 0 })
  const pageCount = Math.max(1, Math.ceil(findings.length / PAGE_SIZE))
  // Deleting the last address on the last page moves back a page
  const page = Math.min(pageState.latest === latestAddress ? pageState.page : 0, pageCount - 1)
  const listRef = useRef<HTMLUListElement>(null)

  const goToPage = (next: number) => {
    setPageState({ page: next, latest: latestAddress })
    // Keep the list's top in view, so a new page starts where the reader is looking
    const list = listRef.current
    if (list && list.getBoundingClientRect().top < 0) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      list.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' })
    }
  }

  if (findings.length === 0) return null

  const first = page * PAGE_SIZE
  const last = Math.min(first + PAGE_SIZE, findings.length)

  return (
    <GlassCard
      title="Generated accounts"
      className="@container"
      actions={
        <Suspense fallback={null}>
          <ConnectHint />
        </Suspense>
      }
    >
      {/* Rows split by single lines, as wide as the rest of the card's content */}
      {/* Every row stays mounted and off-page ones are hidden, so a deploy in progress
          keeps its state while someone looks at another page */}
      <ul ref={listRef} className="flex scroll-mt-6 flex-col">
        {findings.map((finding, index) => (
          <FindingItem
            key={finding.address}
            finding={finding}
            isHidden={index < first || index >= last}
            isFirstOnPage={index === first}
            isLastOnPage={index === last - 1}
            isLatest={finding.address === latestAddress}
            now={now}
            hasLine={
              index > first &&
              finding.address !== latestAddress &&
              findings[index - 1].address !== latestAddress
            }
            isDeploying={deploying.has(finding.address)}
            isOpen={finding.address === openAddress}
            onOpenChange={handleOpenChange}
            onDelete={() => remove(finding.address)}
            onDeployStatus={handleDeployStatus}
          />
        ))}
      </ul>
      {pageCount > 1 && (
        // One group in the middle: previous, the page numbers, next
        <nav aria-label="Pages" className="flex items-center justify-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            onClick={() => goToPage(page - 1)}
            disabled={page === 0}
            aria-label="Previous page"
          >
            <ChevronLeft />
          </Button>
          {pageItems(page, pageCount).map((item, index) =>
            item === 'gap' ? (
              <span
                key={`gap-${index}`}
                aria-hidden
                className="w-7 text-center text-sm text-muted-foreground"
              >
                …
              </span>
            ) : (
              <Button
                key={item}
                type="button"
                variant="ghost"
                size="icon-sm"
                // The current page is filled, like the inputs; no border
                className={cn(
                  'tabular-nums',
                  item === page ? 'bg-muted text-foreground' : 'text-muted-foreground',
                )}
                onClick={() => goToPage(item)}
                aria-label={`Page ${item + 1}`}
                aria-current={item === page ? 'page' : undefined}
              >
                {item + 1}
              </Button>
            ),
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            onClick={() => goToPage(page + 1)}
            disabled={page === pageCount - 1}
            aria-label="Next page"
          >
            <ChevronRight />
          </Button>
        </nav>
      )}
    </GlassCard>
  )
}

export default GeneratedAccounts
