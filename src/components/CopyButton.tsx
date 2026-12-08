import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from './ui/button'

/**
 * Copies `value`. Placed inline, right after the text it copies; one size everywhere.
 * Its vertical margin is trimmed so it doesn't make the line taller.
 */
const CopyButton = ({ value, label }: { value: string; label: string }) => {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1500)
    return () => window.clearTimeout(timer)
  }, [copied])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      // Clipboard can be unavailable (permissions, insecure context); the value stays selectable
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      className="-my-1 ml-1 inline-flex shrink-0 align-middle text-muted-foreground"
      onClick={handleCopy}
      aria-label={copied ? 'Copied' : label}
      title={copied ? 'Copied' : label}
    >
      {copied ? <Check /> : <Copy />}
    </Button>
  )
}

export default CopyButton
