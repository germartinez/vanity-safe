import { Collapse, Stack } from '@mui/material'
import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import Header from './Header'
import Progress from './Progress'
import Settings, { SettingsFields, SettingsForm } from './Settings'

const App = () => {
  const [showProgress, setShowProgress] = useState(false)

  const methods = useForm<SettingsForm>({
    mode: 'onChange',
    defaultValues: {
      [SettingsFields.prefix]: '',
      [SettingsFields.suffix]: '',
      [SettingsFields.owners]: [{ address: '' }],
      [SettingsFields.threshold]: 1,
      [SettingsFields.isCaseSensitive]: false,
      [SettingsFields.saltNonce]: '',
    },
  })

  const handleShowProgress = async () => {
    const isValid = await methods.trigger(undefined, { shouldFocus: true })
    if (!isValid) return
    setShowProgress(true)
  }

  return (
    <Stack m="var(--space-3)" spacing="var(--space-3)" alignItems="center" pb="var(--space-6)">
      <Header showProgress={showProgress} />
      <FormProvider {...methods}>
        <Stack
          direction="row"
          spacing={showProgress ? 'var(--space-4)' : '0'}
          padding={showProgress ? 'var(--space-4)' : '0'}
          bgcolor="secondary.main"
          borderRadius={showProgress ? 'var(--space-5)' : 'var(--space-3)'}
          overflow="hidden"
          sx={{ transition: 'all 0.3s' }}
        >
          <Settings showProgress={showProgress} onShowProgress={handleShowProgress} />
          <Collapse in={showProgress} orientation="horizontal">
            <Progress />
          </Collapse>
        </Stack>
      </FormProvider>
    </Stack>
  )
}

export default App
