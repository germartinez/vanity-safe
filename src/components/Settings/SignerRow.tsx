import CloseIcon from '@mui/icons-material/Close'
import { Avatar, Box, FormControl, IconButton, TextField } from '@mui/material'
import makeBlockie from 'ethereum-blockies-base64'
import { useMemo } from 'react'
import { useFormContext } from 'react-hook-form'
import { SettingsFields, SettingsForm } from '.'
import { Owner } from '../../store/accountStore'
import { validateAddress, validateUniqueAddress } from './validation'

const SignerRow = ({
  groupName,
  index,
  isRemovable,
  handleRemoveOwner,
  isSearching,
}: {
  groupName: SettingsFields.owners
  index: number
  isRemovable: boolean
  handleRemoveOwner: (index: number) => void
  isSearching: boolean
}) => {
  const {
    register,
    formState: { errors },
    watch,
  } = useFormContext<SettingsForm>()
  const owners = watch(groupName)
  const owner = owners[index]

  const deps = useMemo(() => {
    return owners.map((_: Owner, i: number) => `${groupName}.${i}.address` as const)
  }, [owners])

  const error = errors[groupName]?.[index]?.address

  return (
    <Box key={index} alignItems="center" position="relative">
      <FormControl fullWidth>
        <TextField
          {...register(`${groupName}.${index}.address`, {
            deps,
            validate: {
              validAddress: validateAddress,
              uniqueAddress: (value) => validateUniqueAddress(value, index, owners),
            },
          })}
          fullWidth
          placeholder={`0x00000000000000000000000000000000000000${index < 9 ? `0${index + 1}` : index + 1}`}
          autoComplete="off"
          sx={{ '& .MuiInputBase-root': { pl: 0 } }}
          disabled={isSearching}
          error={!!error}
          helperText={error?.message}
          InputProps={{
            startAdornment: (
              <Avatar
                src={owner.address && makeBlockie(owner.address)}
                sx={{ width: '36px', height: '36px', m: 'var(--space-1)' }}
              />
            ),
            endAdornment: isRemovable && !isSearching && (
              <IconButton onClick={() => handleRemoveOwner(index)}>
                <CloseIcon />
              </IconButton>
            ),
          }}
        />
      </FormControl>
    </Box>
  )
}

export default SignerRow
