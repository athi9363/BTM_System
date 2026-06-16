import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Chip,
  Divider,
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Alert,
  IconButton,
  Tooltip,
  Link,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  ContentCopy as CopyIcon,
  OpenInNew as OpenInNewIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
} from '@mui/icons-material';
import { transactionAPI } from '../services/api';

/**
 * Transaction Details Dialog Component
 * Displays comprehensive transaction information for detection analysis
 */
const TransactionDetails = ({ open, onClose, transactionHash }) => {
  const [transaction, setTransaction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open && transactionHash) {
      fetchTransactionDetails();
    }
  }, [open, transactionHash]);

  const fetchTransactionDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await transactionAPI.getByHash(transactionHash);
      setTransaction(data);
    } catch (err) {
      console.error('Failed to load transaction details:', err);
      setError('Failed to load transaction details');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
  };

  const getExplorerUrl = (hash, type = 'tx') => {
    const chainId = transaction?.chainId || 137;
    const explorers = {
      1: 'https://etherscan.io',
      137: 'https://polygonscan.com',
      56: 'https://bscscan.com',
    };
    const baseUrl = explorers[chainId] || explorers[137];
    return `${baseUrl}/${type}/${hash}`;
  };

  const getRiskColor = (score) => {
    if (score >= 70) return 'error';
    if (score >= 40) return 'warning';
    return 'success';
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircleIcon color="success" />;
      case 'failed':
        return <ErrorIcon color="error" />;
      default:
        return <WarningIcon color="warning" />;
    }
  };

  if (!open) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Typography variant="h6">Transaction Details</Typography>
          {transaction && (
            <Chip
              icon={getStatusIcon(transaction.status)}
              label={transaction.status.toUpperCase()}
              color={transaction.status === 'success' ? 'success' : 'error'}
            />
          )}
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        {loading && (
          <Box textAlign="center" py={4}>
            <Typography>Loading transaction details...</Typography>
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {transaction && (
          <Box>
            {/* Risk Assessment Section */}
            {transaction.riskScore > 0 && (
              <Paper elevation={2} sx={{ p: 2, mb: 2, bgcolor: 'background.default' }}>
                <Typography variant="h6" gutterBottom>
                  🚨 Risk Assessment
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={4}>
                    <Box textAlign="center">
                      <Typography variant="h3" color={getRiskColor(transaction.riskScore)}>
                        {transaction.riskScore}
                      </Typography>
                      <Typography variant="caption">Risk Score</Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={8}>
                    {transaction.riskFlags && transaction.riskFlags.length > 0 && (
                      <Box>
                        <Typography variant="subtitle2" gutterBottom>
                          Risk Flags:
                        </Typography>
                        <Box display="flex" flexWrap="wrap" gap={1}>
                          {transaction.riskFlags.map((flag, idx) => (
                            <Tooltip key={idx} title={flag.description || ''}>
                              <Chip
                                label={flag.flag || flag}
                                color={
                                  flag.severity === 'high' || flag.severity === 'critical'
                                    ? 'error'
                                    : flag.severity === 'medium'
                                    ? 'warning'
                                    : 'info'
                                }
                                size="small"
                                icon={<WarningIcon />}
                              />
                            </Tooltip>
                          ))}
                        </Box>
                      </Box>
                    )}
                  </Grid>
                </Grid>
              </Paper>
            )}

            {/* Basic Information */}
            <Accordion defaultExpanded>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="h6">Basic Information</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Grid container spacing={2}>
                  <Grid item xs={12}>
                    <Typography variant="caption" color="text.secondary">
                      Transaction Hash
                    </Typography>
                    <Box display="flex" alignItems="center" gap={1}>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
                        {transaction.hash}
                      </Typography>
                      <IconButton size="small" onClick={() => copyToClipboard(transaction.hash)}>
                        <CopyIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => window.open(getExplorerUrl(transaction.hash), '_blank')}
                      >
                        <OpenInNewIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <Typography variant="caption" color="text.secondary">
                      From Address
                    </Typography>
                    <Box display="flex" alignItems="center" gap={1}>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
                        {transaction.from}
                      </Typography>
                      <IconButton size="small" onClick={() => copyToClipboard(transaction.from)}>
                        <CopyIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <Typography variant="caption" color="text.secondary">
                      To Address
                    </Typography>
                    <Box display="flex" alignItems="center" gap={1}>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
                        {transaction.to || 'Contract Creation'}
                      </Typography>
                      {transaction.to && (
                        <IconButton size="small" onClick={() => copyToClipboard(transaction.to)}>
                          <CopyIcon fontSize="small" />
                        </IconButton>
                      )}
                    </Box>
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <Typography variant="caption" color="text.secondary">
                      Value
                    </Typography>
                    <Typography variant="h6">
                      {transaction.valueInEther} {transaction.network === 'polygon' ? 'MATIC' : 'ETH'}
                    </Typography>
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <Typography variant="caption" color="text.secondary">
                      Block Number
                    </Typography>
                    <Typography variant="body2">{transaction.blockNumber.toLocaleString()}</Typography>
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <Typography variant="caption" color="text.secondary">
                      Timestamp
                    </Typography>
                    <Typography variant="body2">
                      {new Date(transaction.timestamp).toLocaleString()}
                    </Typography>
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <Typography variant="caption" color="text.secondary">
                      Transaction Type
                    </Typography>
                    <Chip
                      label={transaction.transactionType || 'unknown'}
                      size="small"
                      color="primary"
                      variant="outlined"
                    />
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <Typography variant="caption" color="text.secondary">
                      Nonce
                    </Typography>
                    <Typography variant="body2">{transaction.nonce}</Typography>
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <Typography variant="caption" color="text.secondary">
                      Chain ID
                    </Typography>
                    <Typography variant="body2">
                      {transaction.chainId} ({transaction.network})
                    </Typography>
                  </Grid>
                </Grid>
              </AccordionDetails>
            </Accordion>

            {/* Gas & Fee Information */}
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="h6">Gas & Fee Details</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={4}>
                    <Typography variant="caption" color="text.secondary">
                      Gas Price
                    </Typography>
                    <Typography variant="body2">
                      {(parseInt(transaction.gasPrice) / 1e9).toFixed(2)} Gwei
                    </Typography>
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <Typography variant="caption" color="text.secondary">
                      Gas Used
                    </Typography>
                    <Typography variant="body2">{transaction.gasUsed?.toLocaleString()}</Typography>
                  </Grid>

                  <Grid item xs={12} md={4}>
                    <Typography variant="caption" color="text.secondary">
                      Gas Limit
                    </Typography>
                    <Typography variant="body2">{transaction.gasLimit?.toLocaleString()}</Typography>
                  </Grid>

                  <Grid item xs={12}>
                    <Typography variant="caption" color="text.secondary">
                      Transaction Fee
                    </Typography>
                    <Typography variant="body2">
                      {transaction.gasUsed && transaction.gasPrice
                        ? ((transaction.gasUsed * parseInt(transaction.gasPrice)) / 1e18).toFixed(6)
                        : '0'}{' '}
                      {transaction.network === 'polygon' ? 'MATIC' : 'ETH'}
                    </Typography>
                  </Grid>
                </Grid>
              </AccordionDetails>
            </Accordion>

            {/* Contract Interaction */}
            {(transaction.functionName || transaction.methodId || transaction.input !== '0x') && (
              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="h6">Contract Interaction</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Grid container spacing={2}>
                    {transaction.contractName && (
                      <Grid item xs={12}>
                        <Typography variant="caption" color="text.secondary">
                          Contract Name
                        </Typography>
                        <Box display="flex" alignItems="center" gap={1}>
                          <Typography variant="body2">{transaction.contractName}</Typography>
                          {transaction.contractVerified && (
                            <Chip label="Verified" color="success" size="small" />
                          )}
                        </Box>
                      </Grid>
                    )}

                    {transaction.functionName && (
                      <Grid item xs={12}>
                        <Typography variant="caption" color="text.secondary">
                          Function Called
                        </Typography>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                          {transaction.functionName}
                        </Typography>
                      </Grid>
                    )}

                    {transaction.methodId && (
                      <Grid item xs={12}>
                        <Typography variant="caption" color="text.secondary">
                          Method ID
                        </Typography>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                          {transaction.methodId}
                        </Typography>
                      </Grid>
                    )}

                    <Grid item xs={12}>
                      <Typography variant="caption" color="text.secondary">
                        Input Data
                      </Typography>
                      <Paper
                        variant="outlined"
                        sx={{
                          p: 1,
                          mt: 1,
                          maxHeight: 200,
                          overflow: 'auto',
                          bgcolor: 'background.default',
                        }}
                      >
                        <Typography
                          variant="caption"
                          sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}
                        >
                          {transaction.input}
                        </Typography>
                      </Paper>
                    </Grid>

                    {transaction.decodedInput && (
                      <Grid item xs={12}>
                        <Typography variant="caption" color="text.secondary">
                          Decoded Parameters
                        </Typography>
                        <Paper variant="outlined" sx={{ p: 1, mt: 1, bgcolor: 'background.default' }}>
                          <pre style={{ margin: 0, fontSize: '12px', whiteSpace: 'pre-wrap' }}>
                            {JSON.stringify(transaction.decodedInput, null, 2)}
                          </pre>
                        </Paper>
                      </Grid>
                    )}
                  </Grid>
                </AccordionDetails>
              </Accordion>
            )}

            {/* Token Transfers */}
            {transaction.tokenTransfers && transaction.tokenTransfers.length > 0 && (
              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="h6">
                    Token Transfers ({transaction.tokenTransfers.length})
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Token</TableCell>
                          <TableCell>Type</TableCell>
                          <TableCell>From</TableCell>
                          <TableCell>To</TableCell>
                          <TableCell align="right">Amount</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {transaction.tokenTransfers.map((transfer, idx) => (
                          <TableRow key={idx}>
                            <TableCell>
                              {transfer.tokenSymbol || transfer.tokenName || 'Unknown'}
                            </TableCell>
                            <TableCell>
                              <Chip label={transfer.tokenType} size="small" variant="outlined" />
                            </TableCell>
                            <TableCell>
                              <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                                {transfer.from.substring(0, 10)}...
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                                {transfer.to.substring(0, 10)}...
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              {transfer.tokenId
                                ? `Token ID: ${transfer.tokenId}`
                                : parseFloat(transfer.value).toFixed(4)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </AccordionDetails>
              </Accordion>
            )}

            {/* Internal Transactions */}
            {transaction.internalTransactions && transaction.internalTransactions.length > 0 && (
              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="h6">
                    Internal Transactions ({transaction.internalTransactions.length})
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Type</TableCell>
                          <TableCell>From</TableCell>
                          <TableCell>To</TableCell>
                          <TableCell align="right">Value</TableCell>
                          <TableCell align="right">Gas Used</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {transaction.internalTransactions.map((internal, idx) => (
                          <TableRow key={idx}>
                            <TableCell>
                              <Chip label={internal.type} size="small" variant="outlined" />
                            </TableCell>
                            <TableCell>
                              <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                                {internal.from.substring(0, 10)}...
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                                {internal.to.substring(0, 10)}...
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              {(parseInt(internal.value) / 1e18).toFixed(6)}
                            </TableCell>
                            <TableCell align="right">{internal.gasUsed?.toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </AccordionDetails>
              </Accordion>
            )}

            {/* Pattern Detection */}
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="h6">Pattern Detection</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={4}>
                    <Box display="flex" alignItems="center" gap={1}>
                      {transaction.isHighValue ? (
                        <CheckCircleIcon color="warning" />
                      ) : (
                        <ErrorIcon color="disabled" />
                      )}
                      <Typography>High Value Transaction</Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={4}>
                    <Box display="flex" alignItems="center" gap={1}>
                      {transaction.isRapidTransaction ? (
                        <CheckCircleIcon color="warning" />
                      ) : (
                        <ErrorIcon color="disabled" />
                      )}
                      <Typography>Rapid Transaction</Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={4}>
                    <Box display="flex" alignItems="center" gap={1}>
                      {transaction.isOddHours ? (
                        <CheckCircleIcon color="warning" />
                      ) : (
                        <ErrorIcon color="disabled" />
                      )}
                      <Typography>Odd Hours Activity</Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={4}>
                    <Box display="flex" alignItems="center" gap={1}>
                      {transaction.isContractCreation ? (
                        <CheckCircleIcon color="info" />
                      ) : (
                        <ErrorIcon color="disabled" />
                      )}
                      <Typography>Contract Creation</Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={4}>
                    <Box display="flex" alignItems="center" gap={1}>
                      {transaction.isWatchlisted ? (
                        <CheckCircleIcon color="error" />
                      ) : (
                        <ErrorIcon color="disabled" />
                      )}
                      <Typography>Watchlisted Address</Typography>
                    </Box>
                  </Grid>
                </Grid>
              </AccordionDetails>
            </Accordion>

            {/* Related Addresses */}
            {transaction.relatedAddresses && transaction.relatedAddresses.length > 0 && (
              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="h6">
                    Related Addresses ({transaction.relatedAddresses.length})
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Box display="flex" flexDirection="column" gap={1}>
                    {transaction.relatedAddresses.map((addr, idx) => (
                      <Box key={idx} display="flex" alignItems="center" gap={1}>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                          {addr}
                        </Typography>
                        <IconButton size="small" onClick={() => copyToClipboard(addr)}>
                          <CopyIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    ))}
                  </Box>
                </AccordionDetails>
              </Accordion>
            )}
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {transaction && (
          <Button
            variant="contained"
            onClick={() => window.open(getExplorerUrl(transaction.hash), '_blank')}
            startIcon={<OpenInNewIcon />}
          >
            View on Explorer
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default TransactionDetails;
