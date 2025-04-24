import AddIcon from '@mui/icons-material/Add'
import { Box, Button, Checkbox, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { Controller, useFieldArray, useFormContext } from 'react-hook-form'
import { useAccountStore } from '../../store/accountStore'
import SignerRow from './SignerRow'
import { validateAtLeastOneOwner, validateHexString, validateThreshold } from './validation'

export enum SettingsFields {
  prefix = 'prefix',
  suffix = 'suffix',
  owners = 'owners',
  threshold = 'threshold',
  isCaseSensitive = 'isCaseSensitive',
  saltNonce = 'saltNonce',
}

export type SettingsForm = {
  [SettingsFields.prefix]: string
  [SettingsFields.suffix]: string
  [SettingsFields.owners]: { address: string }[]
  [SettingsFields.threshold]: number
  [SettingsFields.isCaseSensitive]: boolean
  [SettingsFields.saltNonce]: string
}

const Settings = ({
  showProgress,
  onShowProgress,
}: {
  showProgress: boolean
  onShowProgress: () => void
}) => {
  const isSearching = useAccountStore((state) => state.isSearching)

  const {
    control,
    setValue,
    watch,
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

  const threshold = watch(SettingsFields.threshold)

  const handleAddOwner = () => {
    appendOwner({ address: '' }, { shouldFocus: true })
  }

  const handleRemoveOwner = (index: number) => {
    if (fields.length <= 1) return
    removeOwner(index)
    const newThreshold = Math.min(threshold, fields.length - 1)
    setValue(SettingsFields.threshold, newThreshold)
  }

  return (
    <Box width="570px">
      <Stack
        p="var(--space-3)"
        spacing="var(--space-3)"
        borderRadius="var(--space-3)"
        bgcolor="background.paper"
      >
        <Stack spacing="var(--space-2)">
          <Typography variant="h2">Account</Typography>
          <Grid container spacing="var(--space-1)">
            <Grid size={6}>
              <Stack spacing="var(--space-1)">
                <Stack spacing={0}>
                  <Typography>Address prefix</Typography>
                </Stack>
                <Controller
                  name={SettingsFields.prefix}
                  control={control}
                  rules={{ validate: (value) => validateHexString(true, value) }}
                  render={({ field, fieldState: { error } }) => (
                    <TextField
                      {...field}
                      autoComplete="off"
                      placeholder={isSearching ? '' : '0x1234'}
                      fullWidth
                      disabled={isSearching}
                      error={!!error}
                      helperText={error?.message}
                    />
                  )}
                />
              </Stack>
            </Grid>
            <Grid size={6}>
              <Stack spacing="var(--space-1)">
                <Stack spacing={0}>
                  <Typography>Address suffix</Typography>
                </Stack>
                <Controller
                  name={SettingsFields.suffix}
                  control={control}
                  rules={{ validate: (value) => validateHexString(false, value) }}
                  render={({ field, fieldState: { error } }) => (
                    <TextField
                      {...field}
                      autoComplete="off"
                      placeholder={isSearching ? '' : '5678'}
                      fullWidth
                      disabled={isSearching}
                      error={!!error}
                      helperText={error?.message}
                    />
                  )}
                />
              </Stack>
            </Grid>
            <Grid size={12}>
              <Stack direction="row" alignItems="center">
                <Controller
                  name={SettingsFields.isCaseSensitive}
                  control={control}
                  render={({ field }) => (
                    <Checkbox
                      {...field}
                      checked={field.value}
                      sx={{ marginLeft: '-10px' }}
                      disabled={isSearching}
                    />
                  )}
                />
                <Typography component="span">Case-sensitive</Typography>
              </Stack>
            </Grid>
          </Grid>
          <Stack spacing={1}>
            <Stack spacing={0}>
              <Typography>Account signers</Typography>
              {errors.owners && (
                <Typography color="error" variant="caption">
                  {errors.owners.message}
                </Typography>
              )}
            </Stack>
            {fields.map((_field, index) => (
              <SignerRow
                key={index}
                groupName={SettingsFields.owners}
                index={index}
                isRemovable={fields.length > 1}
                handleRemoveOwner={handleRemoveOwner}
                isSearching={isSearching}
              />
            ))}
            <Button
              startIcon={<AddIcon />}
              onClick={handleAddOwner}
              variant="outlined"
              size="large"
              fullWidth
              disabled={isSearching}
            >
              Add Signer
            </Button>
          </Stack>
          <Stack spacing={1}>
            <Stack spacing={0}>
              <Typography>Account threshold</Typography>
            </Stack>
            <Grid container spacing={1}>
              <Grid size={6}>
                <Controller
                  name={SettingsFields.threshold}
                  control={control}
                  rules={{ validate: (value) => validateThreshold(value, fields) }}
                  render={({ field, fieldState: { error } }) => (
                    <TextField
                      select
                      {...field}
                      fullWidth
                      disabled={isSearching}
                      error={!!error}
                      helperText={error?.message}
                    >
                      {fields.map((_, idx) => (
                        <MenuItem key={idx + 1} value={idx + 1}>
                          {idx + 1}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
            </Grid>
          </Stack>
        </Stack>
        {!showProgress && (
          <Stack spacing="var(--space-1)">
            <Button size="large" variant="contained" onClick={onShowProgress} fullWidth>
              Continue
            </Button>
          </Stack>
        )}
      </Stack>
    </Box>
  )
}

export default Settings
