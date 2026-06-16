import React, { useState, useEffect } from 'react';
import {
  Container,
  Paper,
  Typography,
  TextField,
  Button,
  Box,
  CircularProgress,
  Alert,
  Grid,
  Chip,
  LinearProgress,
  Divider,
} from '@mui/material';
import {
  Search as SearchIcon,
  AccountBalanceWallet as WalletIcon,
} from '@mui/icons-material';
import { walletAPI } from '../services/api';
import RiskScoreDisplay from '../components/RiskScoreDisplay';
import TransactionList from '../components/TransactionList';
import RelationshipGraph from '../components/RelationshipGraph';


/**
 * Wallet Search Page
 * Search and analyze wallet addresses
 */
const WalletSearch = () => {
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);
  const [walletData, setWalletData] = useState(null);

  const handleSearchAddress = async (targetAddr) => {
    setAddress(targetAddr);
    try {
      setLoading(true);
      setError(null);
      setWalletData(null);

      const data = await walletAPI.getProfile(targetAddr);
      setWalletData(data.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch wallet data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryAddress = params.get('address');
    if (queryAddress && queryAddress.length === 42) {
      handleSearchAddress(queryAddress);
    }
  }, [window.location.search]);


  const handleSearch = async () => {
    if (!address || address.length !== 42) {
      setError('Please enter a valid Ethereum address');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setWalletData(null);

      const data = await walletAPI.getProfile(address);
      setWalletData(data.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch wallet data');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async () => {
    try {
      setAnalyzing(true);
      setError(null);

      const data = await walletAPI.analyze(address);
      setWalletData(data.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to analyze wallet');
    } finally {
      setAnalyzing(false);
    }
  };

  const getRiskColor = (level) => {
    const colors = {
      low: 'success',
      medium: 'info',
      high: 'warning',
      critical: 'error',
    };
    return colors[level] || 'default';
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      {/* Header */}
      <Box mb={4}>
        <Typography variant="h4" component="h1" gutterBottom>
          <WalletIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
          Wallet Analysis
        </Typography>
        <Typography color="textSecondary">
          Search and analyze Ethereum wallet addresses for risk assessment
        </Typography>
      </Box>

      {/* Search Box */}
      <Paper sx={{ p: 3, mb: 4 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={8}>
            <TextField
              fullWidth
              label="Wallet Address"
              placeholder="0x..."
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              disabled={loading || analyzing}
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <Button
              fullWidth
              variant="contained"
              startIcon={<SearchIcon />}
              onClick={handleSearch}
              disabled={loading || analyzing}
              sx={{ height: '56px' }}
            >
              Search
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Error Display */}
      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Loading State */}
      {loading && (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress />
        </Box>
      )}

      {/* Wallet Data Display */}
      {walletData && (
        <>
          {/* Profile Overview */}
          <Paper sx={{ p: 3, mb: 3 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">Wallet Profile</Typography>
              <Box display="flex" gap={1}>
                <Button
                  variant="outlined"
                  onClick={handleAnalyze}
                  disabled={analyzing}
                >
                  {analyzing ? 'Analyzing...' : 'Re-analyze'}
                </Button>
                <Button
                  variant="contained"
                  color="secondary"
                  onClick={() => {
                    const sarUrl = `${process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1'}/wallets/${(walletData.profile?.address || address).toLowerCase()}/sar`;
                    window.open(sarUrl, '_blank');
                  }}
                >
                  Export SAR Report
                </Button>
              </Box>
            </Box>

            {analyzing && <LinearProgress sx={{ mb: 2 }} />}

            <Grid container spacing={3}>
              <Grid item xs={12}>
                <Typography variant="caption" color="textSecondary">
                  Address
                </Typography>
                <Typography variant="body1" sx={{ wordBreak: 'break-all' }}>
                  {walletData.profile?.address || address}
                </Typography>
              </Grid>

              {walletData.profile && (
                <>
                  <Grid item xs={12} sm={6} md={3}>
                    <Typography variant="caption" color="textSecondary">
                      Total Transactions
                    </Typography>
                    <Typography variant="h6">
                      {walletData.profile.totalTransactions}
                    </Typography>
                  </Grid>

                  <Grid item xs={12} sm={6} md={3}>
                    <Typography variant="caption" color="textSecondary">
                      Total Volume
                    </Typography>
                    <Typography variant="h6">
                      {walletData.profile.totalVolume.toFixed(4)} ETH
                    </Typography>
                  </Grid>

                  <Grid item xs={12} sm={6} md={3}>
                    <Typography variant="caption" color="textSecondary">
                      First Seen
                    </Typography>
                    <Typography variant="h6">
                      {new Date(walletData.profile.firstSeenAt).toLocaleDateString()}
                    </Typography>
                  </Grid>

                  <Grid item xs={12} sm={6} md={3}>
                    <Typography variant="caption" color="textSecondary">
                      Last Activity
                    </Typography>
                    <Typography variant="h6">
                      {new Date(walletData.profile.lastSeenAt).toLocaleDateString()}
                    </Typography>
                  </Grid>

                  {/* Labels */}
                  {walletData.profile.labels && walletData.profile.labels.length > 0 && (
                    <Grid item xs={12}>
                      <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                        Labels
                      </Typography>
                      <Box>
                        {walletData.profile.labels.map((label) => (
                          <Chip
                            key={label}
                            label={label}
                            size="small"
                            sx={{ mr: 1, mb: 1 }}
                          />
                        ))}
                      </Box>
                    </Grid>
                  )}
                </>
              )}
            </Grid>
          </Paper>

          {/* Risk Score */}
          {walletData.latestRiskScore && (
            <Paper sx={{ p: 3, mb: 3 }}>
              <Typography variant="h6" gutterBottom>
                Risk Assessment
              </Typography>
              <Divider sx={{ mb: 2 }} />

              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Box textAlign="center" p={3}>
                    <Typography variant="h2" color={`${getRiskColor(walletData.latestRiskScore.level)}.main`}>
                      {walletData.latestRiskScore.score}
                    </Typography>
                    <Typography variant="h6" gutterBottom>
                      Risk Score
                    </Typography>
                    <Chip
                      label={walletData.latestRiskScore.level.toUpperCase()}
                      color={getRiskColor(walletData.latestRiskScore.level)}
                      sx={{ mt: 1 }}
                    />
                  </Box>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Typography variant="subtitle2" gutterBottom>
                    Risk Factors
                  </Typography>
                  {walletData.latestRiskScore.factors && (
                    <Box>
                      <RiskFactorItem
                        label="Transaction Frequency"
                        score={walletData.latestRiskScore.factors.transactionFrequency.score}
                        weight={walletData.latestRiskScore.factors.transactionFrequency.weight}
                      />
                      <RiskFactorItem
                        label="Transaction Volume"
                        score={walletData.latestRiskScore.factors.transactionVolume.score}
                        weight={walletData.latestRiskScore.factors.transactionVolume.weight}
                      />
                      <RiskFactorItem
                        label="Small Transfer Pattern"
                        score={walletData.latestRiskScore.factors.smallTransferPattern.score}
                        weight={walletData.latestRiskScore.factors.smallTransferPattern.weight}
                      />
                      <RiskFactorItem
                        label="New Wallet Activity"
                        score={walletData.latestRiskScore.factors.newWalletLargeTransfer.score}
                        weight={walletData.latestRiskScore.factors.newWalletLargeTransfer.weight}
                      />
                      <RiskFactorItem
                        label="Flagged Interactions"
                        score={walletData.latestRiskScore.factors.flaggedWalletInteraction.score}
                        weight={walletData.latestRiskScore.factors.flaggedWalletInteraction.weight}
                      />
                    </Box>
                  )}
                </Grid>

                {/* Indicators */}
                {walletData.latestRiskScore.indicators && walletData.latestRiskScore.indicators.length > 0 && (
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" gutterBottom>
                      Risk Indicators
                    </Typography>
                    <Box>
                      {walletData.latestRiskScore.indicators.map((indicator, index) => (
                        <Alert key={index} severity={getSeverityColor(indicator.severity)} sx={{ mb: 1 }}>
                          <Typography variant="body2">
                            <strong>{indicator.type.replace(/_/g, ' ').toUpperCase()}:</strong>{' '}
                            {indicator.description}
                          </Typography>
                        </Alert>
                      ))}
                    </Box>
                  </Grid>
                )}
              </Grid>
            </Paper>
          )}

          {/* Visual Relationship Graph */}
          {walletData.profile && (
            <Box mb={3}>
              <RelationshipGraph
                walletAddress={walletData.profile.address}
                onNodeClick={handleSearchAddress}
              />
            </Box>
          )}

          {/* Recent Transactions */}
          <TransactionList walletAddress={walletData.profile?.address || address} />
        </>
      )}

    </Container>
  );
};

/**
 * Risk Factor Item Component
 */
const RiskFactorItem = ({ label, score, weight }) => (
  <Box mb={2}>
    <Box display="flex" justifyContent="space-between" mb={0.5}>
      <Typography variant="caption" color="textSecondary">
        {label} (weight: {(weight * 100).toFixed(0)}%)
      </Typography>
      <Typography variant="caption" fontWeight="bold">
        {score.toFixed(1)}
      </Typography>
    </Box>
    <LinearProgress
      variant="determinate"
      value={score}
      color={score > 70 ? 'error' : score > 40 ? 'warning' : 'success'}
    />
  </Box>
);

const getSeverityColor = (severity) => {
  const colors = {
    low: 'info',
    medium: 'warning',
    high: 'error',
  };
  return colors[severity] || 'info';
};

export default WalletSearch;
