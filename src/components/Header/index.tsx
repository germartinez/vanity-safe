import { Stack, Typography } from '@mui/material'

const Header = () => {
  return (
    <Stack spacing={0} width="100%">
      <Typography variant="h1" color="primary.main">
        Vanity Safe
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Generate and deploy Safe accounts with custom addresses.
      </Typography>
    </Stack>
  )
}

export default Header
