require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const database = require('./config/database');
const blockchainMonitor = require('./services/blockchainMonitor');
const mempoolMonitor = require('./services/mempoolMonitor');
const jobQueue = require('./services/jobQueue');
const logger = require('./utils/logger');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiter');

// Import routes
const transactionsRoutes = require('./routes/transactions');
const walletsRoutes = require('./routes/wallets');
const alertsRoutes = require('./routes/alerts');
const systemRoutes = require('./routes/system');
const websocketRoutes = require('./routes/websocket');
const authRoutes = require('./routes/authRoutes');
const graphRoutes = require('./routes/graphRoutes');
const mempoolRoutes = require('./routes/mempoolRoutes');
// Initialize Express app
const app = express();

// Security middleware
app.use(helmet());
app.use(cors());

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
app.use('/api/', apiLimiter);

// API Routes
const API_PREFIX = process.env.API_PREFIX || '/api/v1';

app.use(`${API_PREFIX}/transactions`, transactionsRoutes);
app.use(`${API_PREFIX}/wallets`, walletsRoutes);
app.use(`${API_PREFIX}/alerts`, alertsRoutes);
app.use(`${API_PREFIX}/system`, systemRoutes);
app.use(`${API_PREFIX}/websocket`, websocketRoutes);
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/graph`, graphRoutes);
app.use(`${API_PREFIX}/mempool`, mempoolRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Blockchain Transaction Monitoring System API',
    version: '2.0.0',
    endpoints: {
      transactions: `${API_PREFIX}/transactions`,
      wallets: `${API_PREFIX}/wallets`,
      alerts: `${API_PREFIX}/alerts`,
      system: `${API_PREFIX}/system`,
      websocket: `${API_PREFIX}/websocket`,
      auth: `${API_PREFIX}/auth`,
      graph: `${API_PREFIX}/graph`,
      mempool: `${API_PREFIX}/mempool`,
    },
  });
});

// 404 handler
app.use(notFound);

// Error handler (must be last)
app.use(errorHandler);

// Server configuration
const PORT = process.env.PORT || 5000;

// Graceful shutdown handler
const gracefulShutdown = async (signal) => {
  logger.info(`${signal} received. Starting graceful shutdown...`);
  
  try {
    // Stop blockchain monitor
    blockchainMonitor.stop();
    
    // Stop mempool monitor
    mempoolMonitor.stop();
    
    // Close job queue
    await jobQueue.close();
    
    // Close database connection
    await database.disconnect();
    
    // Close server
    server.close(() => {
      logger.info('Server closed successfully');
      process.exit(0);
    });

    // Force close after 30 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 30000);
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
};

// Start server
let server;

const startServer = async () => {
  try {
    // Connect to database
    await database.connect();
    logger.info('Database connected');

    // Initialize job queue (optional - works without Redis)
    const jobQueueInitialized = await jobQueue.initialize();
    if (jobQueueInitialized) {
      logger.info('Job queue initialized with Redis');
    } else {
      logger.warn('Job queue running in synchronous mode (Redis not available)');
    }

    // Start blockchain monitoring
    await blockchainMonitor.start();
    logger.info('Blockchain monitor started');

    // Start mempool monitoring (if WebSocket URL available)
    if (process.env.ALCHEMY_WS_URL) {
      await mempoolMonitor.start(process.env.ALCHEMY_WS_URL, parseInt(process.env.CHAIN_ID) || 137);
      logger.info('Mempool monitor started');
    }

    // Start HTTP server
    server = app.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT}`);
      logger.info(`📡 API available at http://localhost:${PORT}${API_PREFIX}`);
      logger.info(`🌍 Environment: ${process.env.NODE_ENV}`);
    });

    // Handle shutdown signals
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught errors
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      gracefulShutdown('UNCAUGHT_EXCEPTION');
    });

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
      gracefulShutdown('UNHANDLED_REJECTION');
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Start the application
startServer();

module.exports = app;
