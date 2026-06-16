import axios from 'axios';

/**
 * API Service Configuration
 * Centralized axios instance for API calls
 */
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    const errorMessage = error.response?.data?.error || error.message || 'An error occurred';
    console.error('API Error:', errorMessage);
    return Promise.reject(error);
  }
);

/**
 * Transaction API
 */
export const transactionAPI = {
  getAll: (params) => api.get('/transactions', { params }),
  getByHash: (hash) => api.get(`/transactions/${hash}`),
  getByWallet: (address, params) => api.get(`/transactions/wallet/${address}`, { params }),
  getStats: (params) => api.get('/transactions/stats/general', { params }),
};

/**
 * Wallet API
 */
export const walletAPI = {
  getProfile: (address) => api.get(`/wallets/${address}`),
  analyze: (address) => api.post(`/wallets/${address}/analyze`),
  getRiskHistory: (address, params) => api.get(`/wallets/${address}/risk-history`, { params }),
  getAll: (params) => api.get('/wallets', { params }),
  getStats: () => api.get('/wallets/stats/general'),
};

/**
 * Graph API
 */
export const graphAPI = {
  getWalletGraph: (address, params) => api.get(`/graph/wallet/${address}`, { params }),
};


/**
 * Alert API
 */
export const alertAPI = {
  getAll: (params) => api.get('/alerts', { params }),
  getById: (alertId) => api.get(`/alerts/${alertId}`),
  acknowledge: (alertId, data) => api.patch(`/alerts/${alertId}/acknowledge`, data),
  resolve: (alertId, data) => api.patch(`/alerts/${alertId}/resolve`, data),
  getStats: (params) => api.get('/alerts/stats/general', { params }),
};

/**
 * System API
 */
export const systemAPI = {
  getStatus: () => api.get('/system/status'),
  analyzeBatch: (data) => api.post('/system/analyze-batch', data),
  health: () => api.get('/system/health'),
};

export default api;
