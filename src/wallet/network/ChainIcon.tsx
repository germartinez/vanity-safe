import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { chainIconName } from './chainIconNames'
import { loadIcon } from './chainIcons'

/** A network's icon, or its first letter when there is none; no background of its own */
const ChainIcon = ({
  chain,
  className,
}: {
  chain: { id: number; name: string }
  className?: string
}) => {
  const name = chainIconName(chain)
  const [loaded, setLoaded] = useState<{ name: string; src: string }>()

  useEffect(() => {
    if (!name) return
    let cancelled = false
    loadIcon(name)
      ?.then((src) => !cancelled && setLoaded({ name, src }))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [name])

  const src = loaded && loaded.name === name ? loaded.src : undefined
  return src ? (
    <img src={src} alt="" className={cn('size-5 shrink-0 rounded-full', className)} />
  ) : (
    <span
      aria-hidden
      className={cn(
        'flex size-5 shrink-0 items-center justify-center text-[10px] font-medium text-muted-foreground',
        className,
      )}
    >
      {chain.name.charAt(0)}
    </span>
  )
}

export default ChainIcon
