import { Stack, Typography } from '@mui/material'

const Header = ({ showProgress }: { showProgress: boolean }) => {
  return (
    <Stack spacing={1} width={showProgress ? '1236px' : '570px'} sx={{ transition: 'all 0.3s' }}>
      <Typography variant="h1" color="primary.main">
        Vanity Safe
      </Typography>
      <Typography variant="body2" color="secondary">
        Configure and deploy your desired Safe account
      </Typography>
    </Stack>
  )
}

export default Header
