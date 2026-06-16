import React, { useState, useEffect } from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  IconButton,
  CircularProgress,
  Alert,
  Button,
  Menu,
  MenuItem,
} from '@mui/material';
import {
  Refresh as RefreshIcon,
  CheckCircle as CheckIcon,
  Cancel as CancelIcon,
  FilterList as FilterIcon,
} from '@mui/icons-material';
import { alertAPI } from '../services/api';

/**
 * Alerts Page
 * Display and manage system alerts
 */
const Alerts = () => {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [totalCount, setTotalCount] = useState(0);
  const [filterAnchor, setFilterAnchor] = useState(null);
  const [filters, setFilters] = useState({
    severity: null,
    status: null,
  });

  useEffect(() => {
    fetchAlerts();
  }, [page, rowsPerPage, filters]);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        page: page + 1,
        limit: rowsPerPage,
        ...filters,
      };

      const data = await alertAPI.getAll(params);
      setAlerts(data.data);
      setTotalCount(data.pagination.total);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  };

  const handleAcknowledge = async (alertId) => {
    try {
      await alertAPI.acknowledge(alertId, { acknowledgedBy: 'User' });
      fetchAlerts();
    } catch (err) {
      setError('Failed to acknowledge alert');
    }
  };

  const handleResolve = async (alertId) => {
    try {
      await alertAPI.resolve(alertId, { resolution: 'Resolved by user' });
      fetchAlerts();
    } catch (err) {
      setError('Failed to resolve alert');
    }
  };

  const getSeverityColor = (severity) => {
    const colors = {
      low: 'info',
      medium: 'warning',
      high: 'error',
      critical: 'error',
    };
    return colors[severity] || 'default';
  };

  const getStatusColor = (status) => {
    const colors = {
      new: 'error',
      acknowledged: 'warning',
      investigating: 'info',
      resolved: 'success',
      false_positive: 'default',
    };
    return colors[status] || 'default';
  };

  const handleFilterClick = (event) => {
    setFilterAnchor(event.currentTarget);
  };

  const handleFilterClose = () => {
    setFilterAnchor(null);
  };

  const applyFilter = (filterType, value) => {
    setFilters((prev) => ({ ...prev, [filterType]: value }));
    setPage(0);
    handleFilterClose();
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
        <div>
          <Typography variant="h4" component="h1" gutterBottom>
            Alerts
          </Typography>
          <Typography color="textSecondary">
            Monitor and manage security alerts
          </Typography>
        </div>
        <Box>
          <IconButton onClick={handleFilterClick} sx={{ mr: 1 }}>
            <FilterIcon />
          </IconButton>
          <IconButton onClick={fetchAlerts}>
            <RefreshIcon />
          </IconButton>
        </Box>
      </Box>

      {/* Filter Menu */}
      <Menu
        anchorEl={filterAnchor}
        open={Boolean(filterAnchor)}
        onClose={handleFilterClose}
      >
        <MenuItem disabled>Severity</MenuItem>
        <MenuItem onClick={() => applyFilter('severity', null)}>All</MenuItem>
        <MenuItem onClick={() => applyFilter('severity', 'critical')}>Critical</MenuItem>
        <MenuItem onClick={() => applyFilter('severity', 'high')}>High</MenuItem>
        <MenuItem onClick={() => applyFilter('severity', 'medium')}>Medium</MenuItem>
        <MenuItem onClick={() => applyFilter('severity', 'low')}>Low</MenuItem>
        <MenuItem disabled>---</MenuItem>
        <MenuItem disabled>Status</MenuItem>
        <MenuItem onClick={() => applyFilter('status', null)}>All</MenuItem>
        <MenuItem onClick={() => applyFilter('status', 'new')}>New</MenuItem>
        <MenuItem onClick={() => applyFilter('status', 'acknowledged')}>Acknowledged</MenuItem>
        <MenuItem onClick={() => applyFilter('status', 'resolved')}>Resolved</MenuItem>
      </Menu>

      {/* Active Filters */}
      {(filters.severity || filters.status) && (
        <Box mb={2}>
          {filters.severity && (
            <Chip
              label={`Severity: ${filters.severity}`}
              onDelete={() => applyFilter('severity', null)}
              sx={{ mr: 1 }}
            />
          )}
          {filters.status && (
            <Chip
              label={`Status: ${filters.status}`}
              onDelete={() => applyFilter('status', null)}
            />
          )}
        </Box>
      )}

      {/* Error Display */}
      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Alerts Table */}
      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Alert ID</TableCell>
                <TableCell>Severity</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Title</TableCell>
                <TableCell>Wallet</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Created</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    <CircularProgress />
                  </TableCell>
                </TableRow>
              ) : alerts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    No alerts found
                  </TableCell>
                </TableRow>
              ) : (
                alerts.map((alert) => (
                  <TableRow key={alert.alertId} hover>
                    <TableCell>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                        {alert.alertId}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={alert.severity}
                        color={getSeverityColor(alert.severity)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">
                        {alert.type.replace(/_/g, ' ')}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ whiteSpace: 'normal' }}>
                        {alert.title}
                      </Typography>
                      {alert.report && (
                        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', whiteSpace: 'normal' }}>
                          {alert.report}
                        </Typography>
                      )}
                      <Typography variant="caption" color="textSecondary" sx={{ display: 'block', whiteSpace: 'normal' }}>
                        {alert.description}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                        {alert.walletAddress.substring(0, 10)}...
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={alert.status}
                        color={getStatusColor(alert.status)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">
                        {new Date(alert.createdAt).toLocaleString()}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {alert.status === 'new' && (
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => handleAcknowledge(alert.alertId)}
                          title="Acknowledge"
                        >
                          <CheckIcon fontSize="small" />
                        </IconButton>
                      )}
                      {(alert.status === 'new' || alert.status === 'acknowledged') && (
                        <IconButton
                          size="small"
                          color="success"
                          onClick={() => handleResolve(alert.alertId)}
                          title="Resolve"
                        >
                          <CancelIcon fontSize="small" />
                        </IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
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
          rowsPerPageOptions={[10, 25, 50, 100]}
        />
      </Paper>
    </Container>
  );
};

export default Alerts;
