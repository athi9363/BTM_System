import React, { useState, useEffect } from 'react';
import {
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  CircularProgress,
  Box,
  IconButton,
  Tooltip,
} from '@mui/material';
import { Visibility as VisibilityIcon } from '@mui/icons-material';
import { transactionAPI } from '../services/api';
import TransactionDetails from './TransactionDetails';

/**
 * Transaction List Component
 * Displays transactions for a specific wallet
 */
const TransactionList = ({ walletAddress, limit = 10 }) => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(limit);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedTx, setSelectedTx] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    if (walletAddress) {
      fetchTransactions();
    }
  }, [walletAddress, page, rowsPerPage]);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const data = await transactionAPI.getByWallet(walletAddress, {
        page: page + 1,
        limit: rowsPerPage,
      });
      setTransactions(data.data);
      setTotalCount(data.pagination.total);
    } catch (err) {
      console.error('Failed to load transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    return status === 'success' ? 'success' : status === 'failed' ? 'error' : 'warning';
  };

  const handleViewDetails = (tx) => {
    setSelectedTx(tx.hash);
    setDetailsOpen(true);
  };

  const handleCloseDetails = () => {
    setDetailsOpen(false);
    setSelectedTx(null);
  };

  if (loading && transactions.length === 0) {
    return (
      <Paper sx={{ p: 3 }}>
        <Box display="flex" justifyContent="center">
          <CircularProgress />
        </Box>
      </Paper>
    );
  }

  return (
    <Paper>
      <Box p={2}>
        <Typography variant="h6">Recent Transactions</Typography>
      </Box>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Hash</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>From/To</TableCell>
              <TableCell align="right">Value (ETH)</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Time</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {transactions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  No transactions found
                </TableCell>
              </TableRow>
            ) : (
              transactions.map((tx) => {
                const isSender = tx.from.toLowerCase() === walletAddress.toLowerCase();
                return (
                  <TableRow key={tx.hash} hover>
                    <TableCell>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                        {tx.hash.substring(0, 10)}...
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={isSender ? 'SENT' : 'RECEIVED'}
                        color={isSender ? 'error' : 'success'}
                        size="small"
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                        {isSender
                          ? `To: ${tx.to?.substring(0, 10) || 'Contract'}...`
                          : `From: ${tx.from.substring(0, 10)}...`}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2">
                        {tx.valueInEther.toFixed(6)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={tx.status}
                        color={getStatusColor(tx.status)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">
                        {new Date(tx.timestamp).toLocaleString()}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Tooltip title="View Full Details">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => handleViewDetails(tx)}
                        >
                          <VisibilityIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {totalCount > rowsPerPage && (
        <TablePagination
          component="div"
          count={totalCount}
          page={page}
          onPageChange={(e, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25]}
        />
      )}
      
      <TransactionDetails
        open={detailsOpen}
        onClose={handleCloseDetails}
        transactionHash={selectedTx}
      />
    </Paper>
  );
};

export default TransactionList;
