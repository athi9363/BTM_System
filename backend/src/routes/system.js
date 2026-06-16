const express = require('express');
const router = express.Router();
const blockchainMonitor = require('../services/blockchainMonitor');
const riskAnalyzer = require('../services/riskAnalyzer');
const Transaction = require('../models/Transaction');
const WalletProfile = require('../models/WalletProfile');
const Alert = require('../models/Alert');
const { authenticate } = require('../middleware/auth');

/**
 * @route   GET /api/v1/system/status
 * @desc    Get system status
 * @access  Public
 */
router.get('/status', async (req, res, next) => {
  try {
    const [
      totalTransactions,
      totalWallets,
      totalAlerts,
      unanalyzedTx,
    ] = await Promise.all([
      Transaction.countDocuments(),
      WalletProfile.countDocuments(),
      Alert.countDocuments({ status: { $in: ['new', 'acknowledged'] } }),
      Transaction.countDocuments({ analyzed: false }),
    ]);

    const monitorStatus = blockchainMonitor.getStatus();

    res.json({
      success: true,
      data: {
        status: 'operational',
        uptime: process.uptime(),
        timestamp: new Date(),
        blockchain: {
          monitor: monitorStatus,
        },
        database: {
          totalTransactions,
          totalWallets,
          activeAlerts: totalAlerts,
          unanalyzedTransactions: unanalyzedTx,
        },
        environment: process.env.NODE_ENV,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/v1/system/analyze-batch
 * @desc    Trigger batch analysis of unanalyzed transactions
 * @access  Public
 */
router.post('/analyze-batch', authenticate, async (req, res, next) => {
  try {
    const limit = parseInt(req.body.limit) || 100;
    
    const results = await riskAnalyzer.analyzeUnanalyzedTransactions(limit);

    res.json({
      success: true,
      data: {
        analyzed: results.length,
        results: results.map(r => ({
          wallet: r.walletAddress,
          score: r.score,
          level: r.level,
        })),
      },
      message: `Analyzed ${results.length} wallets`,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/v1/system/health
 * @desc    Comprehensive health check endpoint with monitor metrics
 * @access  Public
 */
router.get('/health', async (req, res) => {
  try {
    const monitorStatus = blockchainMonitor.getStatus();
    
    // Determine overall system health based on monitor status
    const isHealthy = monitorStatus.healthStatus === 'healthy' || 
                     monitorStatus.healthStatus === 'degraded';
    
    // Check database connectivity
    let dbStatus = 'unknown';
    try {
      await Transaction.findOne().limit(1).lean().exec();
      dbStatus = 'connected';
    } catch (dbError) {
      dbStatus = 'disconnected';
    }

    const overallStatus = isHealthy && dbStatus === 'connected' 
      ? 'healthy' 
      : 'unhealthy';

    res.status(overallStatus === 'healthy' ? 200 : 503).json({
      success: overallStatus === 'healthy',
      status: overallStatus,
      timestamp: new Date(),
      components: {
        blockchainMonitor: {
          status: monitorStatus.healthStatus,
          running: monitorStatus.isRunning,
          uptime: monitorStatus.uptime.formatted,
          metrics: {
            blocksProcessed: monitorStatus.metrics.blocksProcessed,
            successRate: monitorStatus.metrics.successRate,
            avgFetchDuration: monitorStatus.metrics.fetchPerformance.avgDuration
          },
          circuitBreaker: monitorStatus.circuitBreaker.open ? 'open' : 'closed'
        },
        database: {
          status: dbStatus
        },
        process: {
          uptime: `${Math.floor(process.uptime())}s`,
          memory: {
            used: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
            total: `${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)}MB`
          }
        }
      }
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      timestamp: new Date(),
      error: error.message
    });
  }
});

module.exports = router;
