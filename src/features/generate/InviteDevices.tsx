import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ChevronDown } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { useFormContext, useFormState, useWatch } from 'react-hook-form'
import { type SharedSearch, inviteLink, rememberInvite } from '@/account/share'
import Collapsible from '@/components/Collapsible'
import type { SettingsForm } from '@/account/form'
import LinkShare from '@/components/LinkShare'

/**
 * Generate on more devices: a link (and its QR code) that opens this same search on
 * another device. Each device starts from its own random nonce, so they never
 * repeat each other, and a found address comes back here through a link of its own.
 */
const InviteDevices = () => {
  const [isOpen, setIsOpen] = useState(false)
  const id = useId()
  const { control, trigger } = useFormContext<SettingsForm>()
  const values = useWatch({ control }) as SharedSearch
  const { isValid } = useFormState({ control })
  const link = isOpen && isValid ? inviteLink(values) : undefined

  // Results only come back for a Safe this device asked help for
  useEffect(() => {
    if (link) rememberInvite(values)
    // The link already changes with every value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link])

  const handleToggle = async () => {
    // Opening checks the account first, jumping to anything that needs fixing
    if (!isOpen && !(await trigger(undefined, { shouldFocus: true }))) return
    setIsOpen(!isOpen)
  }

  return (
    <div className="flex flex-col">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-controls={id}
        className="self-start"
      >
        Get help from another device
        <ChevronDown className={cn('transition-transform', isOpen && 'rotate-180')} />
      </Button>
      <Collapsible id={id} isOpen={isOpen} className="flex flex-col gap-4 pt-4">
        {link ? (
          <LinkShare
            link={link}
            title="Get help from another device"
            description={
              <>
                Scan the code or open the link on another device to generate this same account there
                too, without repeating work. When it finds an address, it gives you a link to share
                it back here with its deployment parameters.
              </>
            }
          />
        ) : (
          <p className="text-sm text-muted-foreground">Fix the account above to get a link.</p>
        )}
      </Collapsible>
    </div>
  )
}

export default InviteDevices
