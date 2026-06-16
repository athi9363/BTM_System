import React, { useState, useEffect } from 'react';
import {
  Container,
  Grid,
  Paper,
  Typography,
  Box,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  Security as SecurityIcon,
  Warning as WarningIcon,
  TrendingUp as TrendingUpIcon,
  AccountBalanceWallet as WalletIcon,
} from '@mui/icons-material';
import { systemAPI, walletAPI, transactionAPI, alertAPI } from '../services/api';

/**
 * Stat Card Component
 */
const StatCard = ({ title, value, icon, color = 'primary' }) => (
  <Paper
    sx={{
      p: 3,
      height: '100%',
      position: 'relative',
      overflow: 'hidden',
      transition: 'transform 0.2s, box-shadow 0.2s',
      '&:hover': {
        transform: 'translateY(-4px)',
        boxShadow: `0 12px 24px -10px rgba(0, 0, 0, 0.4), 0 0 20px 0 ${color === 'primary' ? 'rgba(99, 102, 241, 0.15)' : color === 'info' ? 'rgba(6, 182, 212, 0.15)' : color === 'warning' ? 'rgba(251, 146, 60, 0.15)' : 'rgba(244, 63, 94, 0.15)'}`,
      },
      '&::before': {
        content: '""',
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: '4px',
        background: `linear-gradient(180deg, ${color === 'primary' ? '#6366f1' : color === 'info' ? '#06b6d4' : color === 'warning' ? '#fb923c' : '#f43f5e'} 0%, rgba(0,0,0,0) 100%)`,
      }
    }}
  >
    <Box display="flex" alignItems="center" justifyContent="space-between">
      <Box>
        <Typography color="textSecondary" variant="subtitle2" gutterBottom sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        <Typography variant="h4" component="div" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
          {value}
        </Typography>
      </Box>
      <Box
        sx={{
          backgroundColor: `${color}.light`,
          color: `${color}.main`,
          borderRadius: '12px',
          p: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `inset 0 0 12px 0 ${color === 'primary' ? 'rgba(99, 102, 241, 0.2)' : color === 'info' ? 'rgba(6, 182, 212, 0.2)' : color === 'warning' ? 'rgba(251, 146, 60, 0.2)' : 'rgba(244, 63, 94, 0.2)'}`,
        }}
      >
        {icon}
      </Box>
    </Box>
  </Paper>
);

/**
 * Dashboard Component
 * Main overview of the monitoring system
 */
const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    system: null,
    wallets: null,
    transactions: null,
    alerts: null,
  });

  useEffect(() => {
    fetchDashboardData();
    // Refresh every 30 seconds
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [systemData, walletData, txData, alertData] = await Promise.all([
        systemAPI.getStatus(),
        walletAPI.getStats(),
        transactionAPI.getStats({ timeRange: 24 }),
        alertAPI.getStats({ timeRange: 24 }),
      ]);

      setStats({
        system: systemData.data,
        wallets: walletData.data,
        transactions: txData.data,
        alerts: alertData.data,
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard data');
      console.error('Dashboard error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !stats.system) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      {/* Header */}
      <Box mb={4}>
        <Typography variant="h4" component="h1" gutterBottom>
          Dashboard
        </Typography>
        <Typography color="textSecondary">
          Real-time blockchain transaction monitoring and risk analysis
        </Typography>
      </Box>

      {/* System Status */}
      {stats.system && (
        <Box mb={3}>
          <Alert severity="success" sx={{ mb: 2 }}>
            System Status: {stats.system.status.toUpperCase()} | 
            Network: {stats.system.blockchain.monitor.network} | 
            Current Block: {stats.system.blockchain.monitor.currentBlock}
          </Alert>
        </Box>
      )}

      {/* Main Stats Grid */}
      <Grid container spacing={3} mb={4}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Transactions"
            value={stats.system?.database.totalTransactions.toLocaleString() || '0'}
            icon={<TrendingUpIcon />}
            color="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Wallets"
            value={stats.system?.database.totalWallets.toLocaleString() || '0'}
            icon={<WalletIcon />}
            color="info"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Active Alerts"
            value={stats.system?.database.activeAlerts.toLocaleString() || '0'}
            icon={<WarningIcon />}
            color="warning"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="High Risk Wallets"
            value={stats.wallets?.highRiskWallets.toLocaleString() || '0'}
            icon={<SecurityIcon />}
            color="error"
          />
        </Grid>
      </Grid>

      {/* Transaction Stats */}
      <Grid container spacing={3} mb={4}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Recent Activity (24h)
            </Typography>
            <Box mt={2}>
              <Typography variant="body2" color="textSecondary">
                Transactions: {stats.transactions?.recentTransactions.toLocaleString() || '0'}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Average Value: {stats.transactions?.averageValue.toFixed(4) || '0'} ETH
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Total Volume: {stats.transactions?.totalVolume.toFixed(2) || '0'} ETH
              </Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Alert Summary (24h)
            </Typography>
            <Box mt={2}>
              <Typography variant="body2" color="textSecondary">
                Total Alerts: {stats.alerts?.total || '0'}
              </Typography>
              <Typography variant="body2" color="error.main">
                Critical: {stats.alerts?.bySeverity?.critical || '0'}
              </Typography>
              <Typography variant="body2" color="warning.main">
                High: {stats.alerts?.bySeverity?.high || '0'}
              </Typography>
              <Typography variant="body2" color="info.main">
                Medium: {stats.alerts?.bySeverity?.medium || '0'}
              </Typography>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Wallet Risk Distribution */}
      {stats.wallets?.byRiskLevel && (
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Wallet Risk Distribution
              </Typography>
              <Grid container spacing={2} mt={1}>
                <Grid item xs={6} sm={3}>
                  <Box textAlign="center">
                    <Typography variant="h4" color="success.main">
                      {stats.wallets.byRiskLevel.low || '0'}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      Low Risk
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Box textAlign="center">
                    <Typography variant="h4" color="info.main">
                      {stats.wallets.byRiskLevel.medium || '0'}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      Medium Risk
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Box textAlign="center">
                    <Typography variant="h4" color="warning.main">
                      {stats.wallets.byRiskLevel.high || '0'}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      High Risk
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Box textAlign="center">
                    <Typography variant="h4" color="error.main">
                      {stats.wallets.byRiskLevel.critical || '0'}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      Critical Risk
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Paper>
          </Grid>
        </Grid>
      )}
    </Container>
  );
};

export default Dashboard;
