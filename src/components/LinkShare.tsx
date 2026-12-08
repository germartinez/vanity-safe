import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { drawQr } from './qr'

/** A QR code drawn as one SVG path; dark on white whatever the theme, so phones read it */
const QrCode = ({ path, size }: { path: string; size: number }) => (
  <svg
    viewBox={`0 0 ${size} ${size}`}
    role="img"
    aria-label="QR code of the link"
    shapeRendering="crispEdges"
    className="size-40 shrink-0 rounded-lg bg-white"
  >
    <path d={path} fill="black" />
  </svg>
)

/** Copies the link, saying so for a moment once it's done */
const CopyLinkButton = ({ link }: { link: string }) => {
  const [isCopied, setIsCopied] = useState(false)

  useEffect(() => {
    if (!isCopied) return
    const timer = window.setTimeout(() => setIsCopied(false), 1500)
    return () => window.clearTimeout(timer)
  }, [isCopied])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setIsCopied(true)
    } catch {
      // Clipboard can be unavailable (permissions, insecure context); the link stays selectable
    }
  }

  return (
    <Button type="button" variant="secondary" className="h-9 min-w-24" onClick={handleCopy}>
      {/* Read out when it changes, so the copy is confirmed without looking */}
      <span aria-live="polite">{isCopied ? 'Copied' : 'Copy link'}</span>
    </Button>
  )
}

/**
 * A link to open on another device: its QR code to scan with a phone, and the link itself
 * to copy, in a read-only field that selects all of it when focused
 */
const LinkShare = ({
  link,
  title,
  description,
}: {
  link: string
  /** What the link is for, over the field */
  title: ReactNode
  description: ReactNode
}) => {
  // None when the link holds too much for a phone to scan; copying it still works
  const qr = useMemo(() => drawQr(link), [link])
  return (
    // The QR code stands on its own, at full size; the frame holds only the text and link
    <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch sm:gap-4">
      {qr && <QrCode {...qr} />}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 rounded-xl border border-border/70 p-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
          {!qr && (
            <p className="text-sm text-muted-foreground">
              This link holds too much for a QR code, so copy it instead.
            </p>
          )}
        </div>
        <div className="flex min-w-0 gap-2">
          <Input
            readOnly
            value={link}
            aria-label="Link"
            className="h-9 flex-1 text-[13px] text-muted-foreground normal-nums md:text-[13px]"
            onFocus={(event) => event.currentTarget.select()}
            // A click would otherwise place the cursor, undoing the selection from focus
            onMouseUp={(event) => event.preventDefault()}
          />
          <CopyLinkButton link={link} />
        </div>
      </div>
    </div>
  )
}

export default LinkShare
