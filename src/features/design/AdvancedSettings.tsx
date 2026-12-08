import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ArrowUpRight, ChevronDown, FileCode } from 'lucide-react'
import { useState } from 'react'
import { type FieldPath, type Validate, useController, useFormContext } from 'react-hook-form'
import { SAFE_DEPLOYMENTS_TAG, SAFE_VERSIONS, contractName } from '@/safe/versions'
import AddressInput from '@/components/AddressInput'
import Collapsible from '@/components/Collapsible'
import { FieldError } from '@/components/Field'
import FieldRow from '@/components/FieldRow'
import { SettingsFields, type SettingsForm, advancedDefaults } from '@/account/form'
import {
  validateContractAddress,
  validateHexData,
  validateOptionalAddress,
  validateSetupCall,
} from '@/account/validation'

type TextField = Exclude<
  FieldPath<SettingsForm>,
  'owners' | `owners.${number}` | `owners.${number}.address` | 'threshold' | 'isCaseSensitive'
>

const ADVANCED_FIELDS = Object.keys(advancedDefaults) as (keyof typeof advancedDefaults)[]

const TextInput = ({
  name,
  label,
  placeholder,
  validate,
  deps,
  disabled,
  source,
  official,
  multiline,
}: {
  name: TextField
  deps?: TextField
  label: string
  placeholder?: string
  validate: Validate<string, SettingsForm>
  disabled: boolean
  /** Where the official value is published, for anyone to check */
  source?: string
  /** The official value, to flag a field that no longer has it */
  official?: string
  /** For long values such as calldata: wraps and grows instead of scrolling sideways */
  multiline?: boolean
}) => {
  const { field, fieldState } = useController<SettingsForm, TextField>({
    name,
    rules: { validate, deps },
  })
  const isCustom = official !== undefined && field.value.toLowerCase() !== official.toLowerCase()
  return (
    <FieldRow
      label={label}
      htmlFor={name}
      detail={
        source && (
          <span className="flex flex-wrap items-center gap-x-2">
            <a
              href={source}
              target="_blank"
              rel="noreferrer"
              title={`The official value in safe-deployments ${SAFE_DEPLOYMENTS_TAG}`}
              className="inline-flex items-center gap-0.5 underline-offset-4 hover:text-foreground hover:underline"
            >
              Source
              <ArrowUpRight className="size-3" />
            </a>
            {isCustom && <span className="text-primary">Edited</span>}
          </span>
        )
      }
    >
      {multiline ? (
        <Textarea
          {...field}
          id={name}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={!!fieldState.error}
          rows={3}
          className="max-h-48 break-all normal-nums"
        />
      ) : (
        <AddressInput
          {...field}
          address={field.value}
          caption={contractName(field.value)}
          icon={<FileCode />}
          id={name}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={!!fieldState.error}
        />
      )}
      {fieldState.error && <FieldError message={fieldState.error.message} />}
    </FieldRow>
  )
}

const AdvancedSettings = ({ isSearching }: { isSearching: boolean }) => {
  const [isOpen, setIsOpen] = useState(false)
  const {
    watch,
    formState: { errors },
  } = useFormContext<SettingsForm>()

  const values = watch(ADVANCED_FIELDS)
  const version = watch(SettingsFields.safeVersion)
  const contracts = SAFE_VERSIONS[version]
  const isModified = ADVANCED_FIELDS.some((name, index) => values[index] !== advancedDefaults[name])
  // Never hide a problem behind a closed section. Once opened for one, it stays open, so
  // fixing or resetting the field doesn't snap it shut
  const hasErrors = ADVANCED_FIELDS.some((name) => errors[name])
  if (hasErrors && !isOpen) setIsOpen(true)
  const isExpanded = isOpen || hasErrors

  return (
    <div className="flex flex-col border-t border-border/70 pt-4">
      {/* Undoing changes is the Account card's Reset all, in its header */}
      <div className="flex items-center">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          // Can't close while a field inside needs fixing
          onClick={() => !hasErrors && setIsOpen(!isOpen)}
          aria-expanded={isExpanded}
          aria-controls="advanced-settings"
        >
          Advanced
          {/* Changed settings show even while the section is closed */}
          {isModified && ' (Edited)'}
          <ChevronDown className={cn('transition-transform', isExpanded && 'rotate-180')} />
        </Button>
      </div>

      {/* Stays mounted while closed so its fields are still validated */}
      <Collapsible id="advanced-settings" isOpen={isExpanded} className="flex flex-col gap-4 pt-4">
        <TextInput
          name={SettingsFields.factory}
          label="Proxy factory"
          source={contracts?.sources.factory}
          official={contracts?.factory}
          validate={validateContractAddress}
          disabled={isSearching}
        />
        <TextInput
          name={SettingsFields.singleton}
          label="Singleton"
          source={contracts?.sources.singleton}
          official={contracts?.singleton}
          validate={validateContractAddress}
          disabled={isSearching}
        />
        <TextInput
          name={SettingsFields.fallbackHandler}
          label="Fallback handler"
          source={contracts?.sources.fallbackHandler}
          official={contracts?.fallbackHandler}
          placeholder="None"
          validate={validateOptionalAddress}
          disabled={isSearching}
        />

        <TextInput
          name={SettingsFields.setupTo}
          label="Setup call to"
          source={contracts?.sources.setupTo}
          official={contracts?.setupTo}
          placeholder="None"
          validate={(value, form) =>
            validateOptionalAddress(value) === true
              ? validateSetupCall(value, form.setupData)
              : validateOptionalAddress(value)
          }
          disabled={isSearching}
        />
        <TextInput
          name={SettingsFields.setupData}
          label="Setup call data"
          multiline
          source={contracts?.sources.setupData}
          official={contracts?.setupData}
          placeholder="0x"
          validate={validateHexData}
          deps={SettingsFields.setupTo}
          disabled={isSearching}
        />
        <p className="-mt-1 text-sm text-muted-foreground sm:pl-[9.5rem]">
          A delegate call during setup. By default it&apos;s Safe&apos;s own SafeToL2Setup, which
          makes the Safe use its L2 version on every network but Ethereum.
        </p>
      </Collapsible>
    </div>
  )
}

export default AdvancedSettings
