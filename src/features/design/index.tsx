import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useEffect, useRef, useState } from 'react'
import { Controller, useFieldArray, useFormContext } from 'react-hook-form'
import { useActivityStore } from '@/stores/activityStore'
import { FieldError } from '@/components/Field'
import FieldRow from '@/components/FieldRow'
import GlassCard from '@/components/GlassCard'
import AdvancedSettings from './AdvancedSettings'
import NumberStepper from './NumberStepper'
import SignerRow from './SignerRow'
import { SettingsFields, type SettingsForm, blankAccount, isBlankAccount } from '@/account/form'
import {
  validateAtLeastOneOwner,
  validateHexString,
  validatePattern,
  validateThreshold,
} from '@/account/validation'

// How long a row takes to close: Collapsible's transition
const COLLAPSE_MS = 300

const DesignAccount = ({
  onContinue,
  isReadOnly = false,
  onReset,
}: {
  onContinue: () => void
  /** Opened from an invite: the settings are the inviting device's, so they can't change */
  isReadOnly?: boolean
  /** Reset all on an invite: clears its settings and leaves it, for an address of one's own */
  onReset?: () => void
}) => {
  const isGenerating = useActivityStore((state) => state.isSearching)
  // Fields are locked while generating, and for an invite until it's left
  const isSearching = isGenerating || isReadOnly

  const {
    control,
    reset,
    watch,
    setValue,
    getValues,
    trigger,
    getFieldState,
    formState: { errors },
  } = useFormContext<SettingsForm>()

  const {
    fields,
    append: appendOwner,
    remove: removeOwner,
  } = useFieldArray({
    control,
    name: SettingsFields.owners,
    rules: { validate: validateAtLeastOneOwner },
  })

  // Rows there from the start just show; rows added later open smoothly
  const [initialIds] = useState(() => new Set(fields.map(({ id }) => id)))
  // Rows closing before they're removed, so their space shrinks away smoothly
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set())
  const fieldsRef = useRef(fields)
  useEffect(() => {
    fieldsRef.current = fields
  })

  const handleAddOwner = () => {
    // The row focuses itself, without the scroll jump focusing here would cause
    appendOwner({ address: '' }, { shouldFocus: false })
  }

  const handleRemoveOwner = (index: number) => {
    const { id } = fields[index]
    if (fields.length - leaving.size <= 1 || leaving.has(id)) return
    setLeaving((current) => new Set(current).add(id))
    const remove = () => {
      setLeaving((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
      // Found again by id: rows before it may have gone meanwhile
      const at = fieldsRef.current.findIndex((field) => field.id === id)
      if (at === -1) return
      const remaining = fieldsRef.current.length - 1
      removeOwner(at)
      setValue(SettingsFields.threshold, Math.min(getValues(SettingsFields.threshold), remaining))
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) remove()
    else window.setTimeout(remove, COLLAPSE_MS)
  }

  // Moves on only once every field checks out, jumping to the first that doesn't
  const handleContinue = async () => {
    if (await trigger(undefined, { shouldFocus: true })) onContinue()
  }

  return (
    <GlassCard
      title="Design new account"
      // The account's one reset: clears everything, signers and Advanced included, once
      // anything's been filled in. On an invite it's the way out, to an address of one's own
      actions={
        (isReadOnly || !isBlankAccount(watch())) && (
          <Button
            type="button"
            size="sm"
            className="h-8"
            onClick={isReadOnly ? onReset : () => reset(blankAccount())}
            disabled={isGenerating}
          >
            Reset all
          </Button>
        )
      }
    >
      <FieldRow label="Address" detail="Prefix and suffix">
        {/* Side by side at every width, prefix first like in the address */}
        <div className="grid grid-cols-2 gap-3">
          <Controller
            name={SettingsFields.prefix}
            control={control}
            rules={{
              validate: {
                hex: (value) => validateHexString(true, value),
                pattern: (value, values) => validatePattern(value, values.suffix),
              },
            }}
            render={({ field, fieldState: { error } }) => (
              <div className="flex min-w-0 flex-col gap-1.5">
                <Input
                  {...field}
                  id={field.name}
                  aria-label="Address prefix"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="0x1234"
                  maxLength={42}
                  disabled={isSearching}
                  aria-invalid={!!error}
                  className="h-10 normal-nums"
                />
                <FieldError message={error?.message} />
              </div>
            )}
          />
          <Controller
            name={SettingsFields.suffix}
            control={control}
            rules={{ validate: (value) => validateHexString(false, value) }}
            render={({ field, fieldState: { error } }) => (
              <div className="flex min-w-0 flex-col gap-1.5">
                <Input
                  {...field}
                  id={field.name}
                  aria-label="Address suffix"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="5678"
                  maxLength={40}
                  onChange={(event) => {
                    field.onChange(event)
                    // The prefix error may be about both fields together
                    if (getFieldState(SettingsFields.prefix).error) trigger(SettingsFields.prefix)
                  }}
                  disabled={isSearching}
                  aria-invalid={!!error}
                  className="h-10 normal-nums"
                />
                <FieldError message={error?.message} />
              </div>
            )}
          />
        </div>

        <Controller
          name={SettingsFields.isCaseSensitive}
          control={control}
          render={({ field }) => (
            <div className="flex items-center gap-2">
              <Checkbox
                id={field.name}
                ref={field.ref}
                name={field.name}
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                onBlur={field.onBlur}
                disabled={isSearching}
              />
              <Label htmlFor={field.name} className="font-normal">
                Case sensitive
              </Label>
            </div>
          )}
        />
      </FieldRow>

      <FieldRow label="Signers" detail="Who can sign">
        {/* Each row carries the space under it; this takes back the last one's */}
        <div className="-mb-2 flex flex-col">
          {fields.map((field, index) => (
            <SignerRow
              key={field.id}
              groupName={SettingsFields.owners}
              index={index}
              isRemovable={fields.length - leaving.size > 1}
              handleRemoveOwner={handleRemoveOwner}
              isSearching={isSearching}
              isNew={!initialIds.has(field.id)}
              isLeaving={leaving.has(field.id)}
            />
          ))}
        </div>
        <FieldError message={errors.owners?.root?.message} />
        <Button
          type="button"
          variant="default"
          size="sm"
          className="self-start"
          onClick={handleAddOwner}
          disabled={isSearching}
        >
          Add signer
        </Button>
      </FieldRow>

      <Controller
        name={SettingsFields.threshold}
        control={control}
        rules={{ validate: (value) => validateThreshold(value, fields) }}
        render={({ field, fieldState: { error } }) => (
          <FieldRow label="Threshold" htmlFor={field.name} detail="Signatures needed">
            <div className="flex items-center gap-3">
              <NumberStepper
                ref={field.ref}
                id={field.name}
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                min={1}
                max={Math.max(1, fields.length - leaving.size)}
                disabled={isSearching}
                invalid={!!error}
                label="threshold"
              />
              <span className="text-sm text-muted-foreground">
                out of {fields.length} {fields.length === 1 ? 'signer' : 'signers'}
              </span>
            </div>
            <FieldError message={error?.message} />
          </FieldRow>
        )}
      />

      <AdvancedSettings isSearching={isSearching} />

      <Button
        type="button"
        className="mt-auto h-11 w-full text-base"
        onClick={() => void handleContinue()}
      >
        Continue
      </Button>
    </GlassCard>
  )
}

export default DesignAccount
