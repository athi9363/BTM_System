/**
 * Pending Transaction / Mempool Routes
 * API endpoints for pending transaction monitoring
 */

const express = require('express');
const router = express.Router();
const PendingTransaction = require('../models/PendingTransaction');
const { optionalAuth } = require('../middleware/auth');
const logger = require('../utils/logger');

/**
 * GET /api/mempool/pending
 * Get pending transactions
 */
router.get('/pending', optionalAuth, async (req, res) => {
  try {
    const {
      chainId = 137,
      page = 1,
      limit = 50,
      status = 'pending',
      minValue,
      sortBy = 'firstSeenAt',
      order = 'desc',
    } = req.query;

    const query = { chainId: parseInt(chainId), status };
    
    if (minValue) {
      query.valueInEther = { $gte: parseFloat(minValue) };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOrder = order === 'asc' ? 1 : -1;

    const [transactions, total] = await Promise.all([
      PendingTransaction.find(query)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(parseInt(limit)),
      PendingTransaction.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        transactions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    logger.error('Pending transactions fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch pending transactions',
    });
  }
});

/**
 * GET /api/mempool/pending/:hash
 * Get pending transaction by hash
 */
router.get('/pending/:hash', optionalAuth, async (req, res) => {
  try {
    const { hash } = req.params;

    const transaction = await PendingTransaction.findOne({ hash });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        error: 'Pending transaction not found',
      });
    }

    res.json({
      success: true,
      data: transaction,
    });
  } catch (error) {
    logger.error('Pending transaction fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch pending transaction',
    });
  }
});

/**
 * GET /api/mempool/wallet/:address
 * Get pending transactions for a wallet
 */
router.get('/wallet/:address', optionalAuth, async (req, res) => {
  try {
    const { address } = req.params;
    const { chainId = 137 } = req.query;
    
    const normalizedAddress = address.toLowerCase();

    const transactions = await PendingTransaction.find({
      chainId: parseInt(chainId),
      status: 'pending',
      $or: [
        { from: normalizedAddress },
        { to: normalizedAddress },
      ],
    }).sort({ firstSeenAt: -1 }).limit(100);

    res.json({
      success: true,
      data: {
        address: normalizedAddress,
        pendingCount: transactions.length,
        transactions,
      },
    });
  } catch (error) {
    logger.error('Wallet pending transactions fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch wallet pending transactions',
    });
  }
});

/**
 * GET /api/mempool/flagged
 * Get flagged pending transactions (high risk)
 */
router.get('/flagged', optionalAuth, async (req, res) => {
  try {
    const { chainId = 137, limit = 50 } = req.query;

    const transactions = await PendingTransaction.find({
      chainId: parseInt(chainId),
      status: 'pending',
      riskScore: { $gte: 50 },
    })
      .sort({ riskScore: -1, firstSeenAt: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      data: {
        flaggedCount: transactions.length,
        transactions,
      },
    });
  } catch (error) {
    logger.error('Flagged pending fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch flagged pending transactions',
    });
  }
});

/**
 * GET /api/mempool/stats
 * Get mempool statistics
 */
router.get('/stats', optionalAuth, async (req, res) => {
  try {
    const { chainId = 137 } = req.query;

    const [pending, confirmed, dropped, flagged, byRiskFlag] = await Promise.all([
      PendingTransaction.countDocuments({ chainId: parseInt(chainId), status: 'pending' }),
      PendingTransaction.countDocuments({ chainId: parseInt(chainId), status: 'confirmed' }),
      PendingTransaction.countDocuments({ chainId: parseInt(chainId), status: 'dropped' }),
      PendingTransaction.countDocuments({
        chainId: parseInt(chainId),
        status: 'pending',
        riskScore: { $gte: 50 },
      }),
      PendingTransaction.aggregate([
        { $match: { chainId: parseInt(chainId), status: 'pending' } },
        { $unwind: '$riskFlags' },
        { $group: { _id: '$riskFlags', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    // Get recent pending tx rate (last hour)
    const oneHourAgo = new Date(Date.now() - 3600000);
    const recentPending = await PendingTransaction.countDocuments({
      chainId: parseInt(chainId),
      firstSeenAt: { $gte: oneHourAgo },
    });

    // Get average confirmation time
    const confirmationTimes = await PendingTransaction.aggregate([
      {
        $match: {
          chainId: parseInt(chainId),
          status: 'confirmed',
          confirmedAt: { $exists: true },
        },
      },
      {
        $project: {
          confirmTime: {
            $subtract: ['$confirmedAt', '$firstSeenAt'],
          },
        },
      },
      {
        $group: {
          _id: null,
          avgTime: { $avg: '$confirmTime' },
          minTime: { $min: '$confirmTime' },
          maxTime: { $max: '$confirmTime' },
        },
      },
    ]);

    res.json({
      success: true,
      data: {
        chainId: parseInt(chainId),
        counts: {
          pending,
          confirmed,
          dropped,
          flagged,
        },
        recentPendingPerHour: recentPending,
        riskFlagDistribution: byRiskFlag.reduce((acc, f) => {
          acc[f._id] = f.count;
          return acc;
        }, {}),
        confirmationTimes: confirmationTimes[0] || {
          avgTime: null,
          minTime: null,
          maxTime: null,
        },
      },
    });
  } catch (error) {
    logger.error('Mempool stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch mempool statistics',
    });
  }
});

/**
 * GET /api/mempool/large
 * Get large pending transactions
 */
router.get('/large', optionalAuth, async (req, res) => {
  try {
    const { chainId = 137, threshold = 10, limit = 50 } = req.query;

    const transactions = await PendingTransaction.find({
      chainId: parseInt(chainId),
      status: 'pending',
      valueInEther: { $gte: parseFloat(threshold) },
    })
      .sort({ valueInEther: -1 })
      .limit(parseInt(limit));

    const totalValue = transactions.reduce((sum, tx) => sum + tx.valueInEther, 0);

    res.json({
      success: true,
      data: {
        count: transactions.length,
        totalValue,
        threshold: parseFloat(threshold),
        transactions,
      },
    });
  } catch (error) {
    logger.error('Large pending fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch large pending transactions',
    });
  }
});

/**
 * GET /api/mempool/contracts
 * Get pending contract creation transactions
 */
router.get('/contracts', optionalAuth, async (req, res) => {
  try {
    const { chainId = 137, limit = 50 } = req.query;

    const transactions = await PendingTransaction.find({
      chainId: parseInt(chainId),
      status: 'pending',
      riskFlags: 'CONTRACT_CREATION',
    })
      .sort({ firstSeenAt: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      data: {
        count: transactions.length,
        transactions,
      },
    });
  } catch (error) {
    logger.error('Contract creation fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch contract creation transactions',
    });
  }
});

module.exports = router;
