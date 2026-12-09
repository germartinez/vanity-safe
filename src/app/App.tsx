import { type ReactNode, useEffect, useRef, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { navigate, useView } from './useView'
import { useFindingsStore } from '@/stores/findingsStore'
import { readSavedSearch } from '@/features/generate/savedSearch'
import {
  type SharedResult,
  type SharedSearch,
  clearShareLink,
  isInvitedSafe,
  readShareLink,
  verifyResult,
} from '@/account/share'
import Background from './background'
import Header from './header'
import Menu from './header/Menu'
import Footer from './header/Footer'
import Wallet from './header/Wallet'
import Ideas from '@/features/ideas'
import Notice from '@/components/Notice'
import GeneratedAccounts from '@/features/accounts'
import GenerateAccount from '@/features/generate'
import DesignAccount from '@/features/design'
import { type SettingsForm, blankAccount } from '@/account/form'
import SpeedTest from '@/features/speed-test'

type Card = 'notice' | 'account' | 'search' | 'found'

// Matches Tailwind's lg breakpoint, where the title column is sticky
const WIDE = '(min-width: 64rem)'

/**
 * An element's top in the page from layout alone, ignoring transforms: while the cards
 * rise in on load they're drawn far below where they really sit
 */
const layoutTop = (element: HTMLElement) => {
  let top = 0
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement) {
    top += node.offsetTop
  }
  return top
}

type OpenedLink =
  | { kind: 'invite'; search: SharedSearch }
  | { kind: 'result'; result: SharedResult; status: 'added' | 'forged' | 'foreign' }
  | { kind: 'invalid' }

/** The share link the page was opened with, checked */
const readOpenedLink = (): OpenedLink | undefined => {
  const link = readShareLink()
  if (link?.kind !== 'result') return link
  const status = !verifyResult(link.result)
    ? 'forged'
    : isInvitedSafe(link.result.config)
      ? 'added'
      : 'foreign'
  return { ...link, status }
}

// The settings of the search this browser last ran, if any
const savedAccount = readSavedSearch()?.account

/** What to tell the person about the link they opened */
const noticeFor = (link: OpenedLink): { tone: 'info' | 'error'; text: ReactNode } => {
  if (link.kind === 'invalid')
    return { tone: 'error', text: "This link isn't a HexFlex invite or result, or it's cut off." }
  if (link.kind === 'invite')
    return {
      tone: 'info',
      text: (
        <>
          <span className="font-medium">You&apos;re helping another device.</span> Its settings are
          locked below. Continue and press Start; once an address turns up, you&apos;ll get a link
          to send it back. Only open invites from your own devices. To generate an address of your
          own instead, use Reset all.
        </>
      ),
    }
  if (link.status === 'forged')
    return {
      tone: 'error',
      text: "This result doesn't check out: its number doesn't give that address.",
    }
  if (link.status === 'foreign')
    return {
      tone: 'error',
      text: "This result is for a Safe this device didn't ask help for, so it wasn't added.",
    }
  return {
    tone: 'info',
    text: (
      <>
        Added <span className="normal-nums">{link.result.address}</span>, found on another device.
      </>
    ),
  }
}

const App = () => {
  const view = useView()
  // A new view starts at its top
  const isFirstView = useRef(true)
  useEffect(() => {
    if (isFirstView.current) {
      isFirstView.current = false
      return
    }
    window.scrollTo(0, 0)
  }, [view])
  const hasFindings = useFindingsStore((state) => state.findings.length > 0)

  // Opened from another device's link: an invite fills in the search, a result adds the
  // address it found. Read once, on load
  const [opened] = useState(readOpenedLink)
  const invite = opened?.kind === 'invite' ? opened.search : undefined
  // Helping the device that sent the invite: its settings stay locked until the person
  // chooses to edit them, which turns this into an ordinary search of their own
  const [isInvited, setInvited] = useState(!!invite)
  // One card at a time: the account, then Generate once it checks out. An invite's
  // account can be looked at but not changed, as its settings belong to the device that
  // sent it
  const [step, setStep] = useState<'account' | 'generate'>('account')
  const [notice, setNotice] = useState(() => opened && noticeFor(opened))
  const leaveInvite = () => {
    if (!isInvited) return
    setInvited(false)
    clearShareLink()
    setNotice(undefined)
  }
  const addFinding = useFindingsStore((state) => state.add)
  // The card to bring up level with the title, once something asks (nothing on load). A
  // new object every time, so asking for the same card again (a second find) still scrolls
  // A result from another device is shown right away
  const [scrollTarget, setScrollTarget] = useState<{ card: Card } | undefined>(() =>
    opened?.kind === 'result' && opened.status === 'added' ? { card: 'found' } : undefined,
  )
  // On an invite, the account and Generate cards are brought up with the notice above them,
  // so what the page is doing for the other device stays in view
  const scrollTo = (card: Card) =>
    setScrollTarget({
      card: isInvited && notice && (card === 'account' || card === 'search') ? 'notice' : card,
    })
  const showAccount = () => {
    setStep('account')
    scrollTo('account')
  }
  const showGenerate = () => {
    setStep('generate')
    scrollTo('search')
  }

  const noticeRef = useRef<HTMLDivElement>(null)
  const accountRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)
  const foundRef = useRef<HTMLDivElement>(null)

  const methods = useForm<SettingsForm>({
    mode: 'onTouched',
    defaultValues: {
      ...blankAccount(),
      // An invite brings its own settings; otherwise the last search's come back
      ...(invite ?? savedAccount),
    },
  })

  // Leaving the invite for an address of one's own starts from a blank account, so
  // nothing of the other device's carries over unnoticed
  const resetInvite = () => {
    leaveInvite()
    methods.reset(blankAccount())
  }

  // A result link leaves the address bar once read, so a reload doesn't add it again, and
  // a checked result goes on the list. An invite stays: a reload, or going back and forward,
  // still opens it as an invite, with its settings locked
  useEffect(() => {
    if (!opened || opened.kind === 'invite') return
    clearShareLink()
    if (opened.kind === 'result' && opened.status === 'added') {
      const { result } = opened
      addFinding({
        address: result.address,
        nonce: result.nonce,
        config: result.config,
        prefix: result.prefix,
        suffix: result.suffix,
        isCaseSensitive: result.isCaseSensitive,
        foundAt: Date.now(),
      })
    }
  }, [opened, addFinding])

  /** Where the active card's top should sit: level with the title on wide screens */
  const anchorTop = () =>
    window.matchMedia(WIDE).matches
      ? (document.getElementById('page-title')?.getBoundingClientRect().top ?? 64)
      : 16

  // Brings the target card up to the title, or as far as the page goes (no extra room
  // below the last card, so the page never scrolls into empty space). Runs again when the
  // list first appears, as a result from a link is added after the first render
  useEffect(() => {
    if (!scrollTarget) return
    const card = {
      notice: noticeRef,
      account: accountRef,
      search: searchRef,
      found: foundRef,
    }[scrollTarget.card].current
    if (!card) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({
      top: layoutTop(card) - anchorTop(),
      behavior: reduceMotion ? 'auto' : 'smooth',
    })
  }, [scrollTarget, hasFindings])

  return (
    <>
      <Background />
      {/* Clips vertical overflow, without making a scroll area: the cards rising in from
          below the screen never add page height, so no scrollbar comes and goes */}
      <main className="mx-auto grid w-full overflow-y-clip max-w-[1320px] gap-x-16 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:px-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,640px)]">
        {/* Title, wallet and menu on top, credits at the bottom of the screen, staying put while the cards scroll */}
        {/* Reaches 12px further left than its content, so the menu's pills, which stick
            out that much to keep their text in line with the title, aren't cut off by the
            scroll area */}
        <aside className="pt-10 sm:pt-16 lg:sticky lg:top-0 lg:-ml-3 lg:flex lg:h-svh lg:flex-col lg:justify-between lg:gap-10 lg:overflow-y-auto lg:pb-16 lg:pl-3">
          <div className="flex flex-col gap-10">
            <Header />
            <Wallet />
            <Menu view={view} />
          </div>
          <Footer className="hidden lg:block" />
        </aside>
        {/* The cards rise into place from below the screen on load; the background and the
            title column beside or above them stay still */}
        <div className="flex min-w-0 flex-col py-10 motion-safe:animate-scroll-in sm:py-16">
          {/* Both views stay mounted, so switching never stops a search or a speed test */}
          <div hidden={view !== 'speed-test'}>
            <SpeedTest isActive={view === 'speed-test'} />
          </div>
          <FormProvider {...methods}>
            {/* Its ideas fill in the form, then open the account to check it over */}
            <div hidden={view !== 'ideas'}>
              <Ideas
                onUse={() => {
                  // An idea fills in the settings, so it ends helping with an invite
                  leaveInvite()
                  setStep('account')
                  navigate('generate')
                }}
              />
            </div>
            <div hidden={view !== 'generate'} className="flex flex-col gap-8">
              {notice && (
                <div ref={noticeRef}>
                  <Notice tone={notice.tone} onDismiss={() => setNotice(undefined)}>
                    {notice.text}
                  </Notice>
                </div>
              )}
              {/* Both stay mounted, so a search keeps its progress while the account shows */}
              <div ref={accountRef} hidden={step !== 'account'}>
                <DesignAccount
                  onContinue={showGenerate}
                  isReadOnly={isInvited}
                  onReset={resetInvite}
                />
              </div>
              <div ref={searchRef} hidden={step !== 'generate'}>
                <GenerateAccount
                  isActive={view === 'generate'}
                  isInvited={isInvited}
                  onFound={() => scrollTo('found')}
                  onAction={() => scrollTo('search')}
                  onBack={showAccount}
                />
              </div>
              {hasFindings && (
                <div ref={foundRef}>
                  <GeneratedAccounts />
                </div>
              )}
            </div>
          </FormProvider>
          <Footer className="mt-12 lg:hidden" />
        </div>
      </main>
    </>
  )
}

export default App
