import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useFormContext } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import AddressInput from '@/components/AddressInput'
import Collapsible from '@/components/Collapsible'
import type { Owner } from '@/account/account'
import { FieldError } from '@/components/Field'
import type { SettingsFields, SettingsForm } from '@/account/form'
import { validateAddress, validateUniqueAddress } from '@/account/validation'

const SignerRow = ({
  groupName,
  index,
  isRemovable,
  handleRemoveOwner,
  isSearching,
  isNew,
  isLeaving,
}: {
  groupName: typeof SettingsFields.owners
  index: number
  isRemovable: boolean
  handleRemoveOwner: (index: number) => void
  isSearching: boolean
  /** Added just now: it grows open smoothly */
  isNew: boolean
  /** Being removed: it closes smoothly before it leaves the form */
  isLeaving: boolean
}) => {
  const {
    register,
    formState: { errors },
    watch,
  } = useFormContext<SettingsForm>()
  const owners = watch(groupName)
  const address = owners[index]?.address ?? ''

  const deps = owners.map((_: Owner, i: number) => `${groupName}.${i}.address` as const)

  const error = errors[groupName]?.[index]?.address

  const field = register(`${groupName}.${index}.address`, {
    deps,
    validate: {
      validAddress: validateAddress,
      uniqueAddress: (value) => validateUniqueAddress(value, index, owners),
    },
  })
  const inputRef = useRef<HTMLInputElement>(null)
  // A new row takes focus as it opens. Without preventScroll, the browser would scroll
  // the still-closed row to bring the input into view, and it would jump as it grows
  useEffect(() => {
    if (isNew) inputRef.current?.focus({ preventScroll: true })
  }, [isNew])

  return (
    // The space under each row lives inside it, so it grows and shrinks along with the row
    <Collapsible isOpen={!isLeaving} growIn={isNew} className="flex flex-col gap-1.5 pb-2">
      <AddressInput
        address={address}
        {...field}
        ref={(element: HTMLInputElement | null) => {
          field.ref(element)
          inputRef.current = element
        }}
        aria-label={`Signer ${index + 1} address`}
        disabled={isSearching}
        aria-invalid={!!error}
        trailing={
          isRemovable &&
          !isSearching && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              onClick={() => handleRemoveOwner(index)}
              aria-label={`Remove signer ${index + 1}`}
            >
              <X />
            </Button>
          )
        }
      />
      <FieldError message={error?.message} />
    </Collapsible>
  )
}

export default SignerRow
