import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme, CssBaseline, Box, AppBar, Toolbar, Typography, Button, Container, Chip } from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Search as SearchIcon,
  Warning as AlertIcon,
  Analytics as AnalyticsIcon,
} from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';

// Pages
import Dashboard from './pages/Dashboard';
import WalletSearch from './pages/WalletSearch';
import Alerts from './pages/Alerts';
import Analytics from './pages/Analytics';

// Global Components
import LiveNotifier from './components/LiveNotifier';

// Create dark theme
const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#6366f1', // Indigo Glow
      light: 'rgba(99, 102, 241, 0.15)',
    },
    secondary: {
      main: '#06b6d4', // Cyan Flow
      light: 'rgba(6, 182, 212, 0.15)',
    },
    error: {
      main: '#f43f5e', // Rose Red
    },
    warning: {
      main: '#fb923c', // Orange Alert
    },
    info: {
      main: '#38bdf8', // Light Blue
    },
    success: {
      main: '#10b981', // Emerald Green
    },
    background: {
      default: '#030712', // Cosmic deep black
      paper: 'rgba(15, 23, 42, 0.65)', // Glassmorphism container background
    },
    divider: 'rgba(255, 255, 255, 0.08)',
  },
  typography: {
    fontFamily: '"Plus Jakarta Sans", "Roboto", "Helvetica", sans-serif',
    h4: {
      fontWeight: 800,
      letterSpacing: '-0.03em',
    },
    h6: {
      fontWeight: 700,
      letterSpacing: '-0.02em',
    },
    subtitle2: {
      fontWeight: 600,
      letterSpacing: '0.01em',
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#030712',
          backgroundImage: 'radial-gradient(circle at 50% -20%, rgba(99, 102, 241, 0.15) 0%, rgba(3, 7, 18, 0) 50%)',
          backgroundAttachment: 'fixed',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(16px)',
          borderRadius: '16px',
          border: '1px solid rgba(255, 255, 255, 0.07)',
          boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.35)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: '12px',
          fontWeight: 600,
          padding: '8px 16px',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        },
        contained: {
          boxShadow: '0 4px 14px 0 rgba(99, 102, 241, 0.2)',
          '&:hover': {
            boxShadow: '0 6px 20px 0 rgba(99, 102, 241, 0.35)',
          },
        },
        outlined: {
          borderColor: 'rgba(255, 255, 255, 0.12)',
          '&:hover': {
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
            borderColor: 'rgba(255, 255, 255, 0.25)',
          },
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(3, 7, 18, 0.7)',
          backdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
          borderRadius: 0,
        },
      },
    },
  },
});

/**
 * Navigation Bar Component
 */
const NavBar = () => {
  return (
    <AppBar position="sticky" elevation={0} sx={{ top: 0, zIndex: 1100 }}>
      <Container maxWidth="lg">
        <Toolbar sx={{ justifyContent: 'space-between', px: '0px !important' }}>
          <Box display="flex" alignItems="center" gap={1}>
            <Typography
              variant="h6"
              component="div"
              sx={{
                fontWeight: 800,
                letterSpacing: '-0.02em',
                background: 'linear-gradient(90deg, #6366f1 0%, #06b6d4 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                display: 'flex',
                alignItems: 'center',
                gap: 1
              }}
            >
              🔗 BTM SYSTEM
            </Typography>
            <Chip
              label="PRO INTEL"
              size="small"
              sx={{
                bgcolor: 'rgba(6, 182, 212, 0.1)',
                color: '#06b6d4',
                fontSize: '10px',
                fontWeight: 700,
                border: '1px solid rgba(6, 182, 212, 0.25)',
                height: '18px',
                px: 0.5
              }}
            />
          </Box>
          
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              color="inherit"
              component={RouterLink}
              to="/"
              startIcon={<DashboardIcon />}
              sx={{ '&:hover': { color: '#6366f1' } }}
            >
              Dashboard
            </Button>
            <Button
              color="inherit"
              component={RouterLink}
              to="/search"
              startIcon={<SearchIcon />}
              sx={{ '&:hover': { color: '#6366f1' } }}
            >
              Search
            </Button>
            <Button
              color="inherit"
              component={RouterLink}
              to="/alerts"
              startIcon={<AlertIcon />}
              sx={{ '&:hover': { color: '#6366f1' } }}
            >
              Alerts
            </Button>
            <Button
              color="inherit"
              component={RouterLink}
              to="/analytics"
              startIcon={<AnalyticsIcon />}
              sx={{ '&:hover': { color: '#6366f1' } }}
            >
              Analytics
            </Button>
          </Box>

          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
            v2.0.0
          </Typography>
        </Toolbar>
      </Container>
    </AppBar>
  );
};

/**
 * Main App Component
 */
function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
          <NavBar />
          <LiveNotifier />
          
          <Box component="main" sx={{ flexGrow: 1, bgcolor: 'background.default' }}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/search" element={<WalletSearch />} />
              <Route path="/alerts" element={<Alerts />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Box>

          {/* Footer */}
          <Box
            component="footer"
            sx={{
              py: 3,
              px: 2,
              mt: 'auto',
              backgroundColor: 'background.paper',
            }}
          >
            <Container maxWidth="lg">
              <Typography variant="body2" color="text.secondary" align="center">
                Blockchain Transaction Monitoring System © {new Date().getFullYear()}
              </Typography>
            </Container>
          </Box>
        </Box>
      </Router>
    </ThemeProvider>
  );
}

export default App;
