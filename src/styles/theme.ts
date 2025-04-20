import { createTheme } from '@mui/material/styles'

const theme = createTheme({
  components: {
    MuiAppBar: {
      styleOverrides: {
        root: {
          boxShadow: 'none',
          background: 'transparent',
          position: 'static',
        },
      },
    },
    MuiToolbar: {
      styleOverrides: {
        root: {
          padding: '16px !important',
          minHeight: '0',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          boxShadow: 'none',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          justifyContent: 'start',
          boxShadow: 'none',
          position: 'relative',
          borderRadius: 'var(--space-3)',
        },
      },
    },
    MuiAccordionSummary: {
      styleOverrides: {
        root: {
          minHeight: 0,
          '& .Mui-expanded': {
            minHeight: 0,
          },
          '& .MuiAccordionSummary-content': {
            margin: 0,
            '&.Mui-expanded': {
              margin: 0,
            },
          },
        },
      },
    },
    MuiAccordionDetails: {
      styleOverrides: {
        root: {
          padding: 0,
        },
      },
    },
    MuiLink: {
      styleOverrides: {
        root: {
          textDecoration: 'none',
          color: 'inherit',
          '&:hover': {
            color: 'var(--color-info-main) !important',
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: () => ({
          borderWidth: '1px',
          borderRadius: 'var(--space-2)',
          fontWeight: 'bold',
          textTransform: 'none',
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none',
          },
          '&:active': {
            boxShadow: 'none',
          },
          padding: '8px 16px',
        }),
        sizeLarge: {
          padding: '12px 24px',
        },
        outlined: {
          padding: '6px 16px',
          '& .MuiButton-sizeLarge': {
            padding: '10px 24px',
          },
        },
        contained: {
          padding: '8px 16px',
          '& .MuiButton-sizeLarge': {
            padding: '12px 24px',
          },
        },
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          '& .MuiToggleButton-root': {
            color: 'var(--color-text)',
            textTransform: 'none',
            padding: 'var(--space-2) var(--space-4)',
            '& .Mui-selected': {
              bgcolor: 'primary.main',
            },
          },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        root: {
          '& .MuiTabs-indicator': {
            display: 'none',
          },
        },
      },
    },
    MuiFormControlLabel: {
      styleOverrides: {
        root: {
          margin: 0,
          '& .MuiTypography-root': {
            display: 'inline',
          },
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        root: () => ({
          fontSize: '14px',
          borderRadius: 'var(--space-1) !important',
          '& .MuiOutlinedInput': {
            border: 'none',
          },
          '& .MuiOutlinedInput:hover': {
            border: 'none',
          },
          '&:focus': {
            border: 'none',
          },
        }),
        disabled: {
          color: 'red !important',
          '& .MuiInputBase-input': {
            color: 'red !important',
            WebkitTextFillColor: 'red !important',
          },
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: {
          borderRadius: 'var(--space-1)',
        },
        icon: {
          color: '#BDBDBD',
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          boxShadow: 'none',
          borderRadius: '8px !important',
          marginTop: '8px',
          '& .MuiMenuItem-root': {
            padding: '8px 16px',
            fontSize: '14px',
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            },
            '&.Mui-selected': {
              backgroundColor: 'var(--color-primary-light)',
            },
          },
          '& .MuiMenuItem-root ul': {
            border: '1px solid blue',
          },
        },
      },
    },
    MuiPopover: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(0, 0, 0, 0.3)',
        },
      },
    },
  },
  typography: {
    fontFamily: 'inherit',
  },
  palette: {
    text: {
      primary: '#212121',
      secondary: '#757575',
      disabled: '#BDBDBD',
    },
    background: {
      default: '#EEEEEE',
      paper: '#FFFFFF',
    },
    grey: {
      50: '#FAFAFA',
      100: '#F4F4F4',
      200: '#EEEEEE',
      300: '#E0E0E0',
      400: '#BDBDBD',
      500: '#9E9E9E',
      600: '#757575',
      700: '#616161',
      800: '#424242',
      900: '#212121',
    },
    success: {
      main: '#388E3C',
      light: '#66BB6A',
      dark: '#1B5E20',
      contrastText: '#FFFFFF',
    },
    info: {
      main: '#1976D2',
      light: '#64B5F6',
      dark: '#0D47A1',
      contrastText: '#FFFFFF',
    },
    error: {
      main: '#D32F2F',
      light: '#E57373',
      dark: '#B71C1C',
      contrastText: '#FFFFFF',
    },
    warning: {
      main: '#FFA000',
      light: '#FFB74D',
      dark: '#F57C00',
      contrastText: '#000000',
    },
    divider: '#BDBDBD',
    action: {
      active: '#D32F2F',
      hover: '#E57373',
      selected: '#FF6659',
      disabled: '#BDBDBD',
      disabledBackground: '#EEEEEE',
    },
  },
})

export default theme
