const express = require('express');
const router = express.Router();
const { body, query, param } = require('express-validator');
const validate = require('../middleware/validator');
const Transaction = require('../models/Transaction');
const transactionEnrichment = require('../services/transactionEnrichment');
const logger = require('../utils/logger');

/**
 * @route   GET /api/v1/transactions
 * @desc    Get transactions with filters and pagination
 * @access  Public
 */
router.get(
  '/',
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('from').optional().isEthereumAddress().withMessage('Invalid from address'),
    query('to').optional().isEthereumAddress().withMessage('Invalid to address'),
    query('minValue').optional().isFloat({ min: 0 }).withMessage('Min value must be positive'),
    query('maxValue').optional().isFloat({ min: 0 }).withMessage('Max value must be positive'),
    query('status').optional().isIn(['success', 'failed', 'pending']).withMessage('Invalid status'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const {
        page = 1,
        limit = 20,
        from,
        to,
        minValue,
        maxValue,
        status,
        startDate,
        endDate,
        sort = '-timestamp',
      } = req.query;

      // Build query
      const query = {};
      
      if (from) query.from = from.toLowerCase();
      if (to) query.to = to.toLowerCase();
      if (status) query.status = status;
      
      if (minValue || maxValue) {
        query.valueInEther = {};
        if (minValue) query.valueInEther.$gte = parseFloat(minValue);
        if (maxValue) query.valueInEther.$lte = parseFloat(maxValue);
      }
      
      if (startDate || endDate) {
        query.timestamp = {};
        if (startDate) query.timestamp.$gte = new Date(startDate);
        if (endDate) query.timestamp.$lte = new Date(endDate);
      }

      const skip = (parseInt(page) - 1) * parseInt(limit);

      // Execute query
      const [transactions, total] = await Promise.all([
        Transaction.find(query)
          .sort(sort)
          .skip(skip)
          .limit(parseInt(limit))
          .lean()
          .exec(),
        Transaction.countDocuments(query),
      ]);

      res.json({
        success: true,
        data: transactions,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit)),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/transactions/:hash
 * @desc    Get transaction by hash
 * @access  Public
 */
router.get(
  '/:hash',
  [
    param('hash').isLength({ min: 66, max: 66 }).withMessage('Invalid transaction hash'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const transaction = await Transaction.findOne({ hash: req.params.hash }).exec();

      if (!transaction) {
        return res.status(404).json({
          success: false,
          error: 'Transaction not found',
        });
      }

      res.json({
        success: true,
        data: transaction,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/transactions/wallet/:address
 * @desc    Get transactions for a wallet
 * @access  Public
 */
router.get(
  '/wallet/:address',
  [
    param('address').isEthereumAddress().withMessage('Invalid wallet address'),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    validate,
  ],
  async (req, res, next) => {
    try {
      const { page = 1, limit = 20, type } = req.query;
      const address = req.params.address.toLowerCase();

      let query = {};
      
      if (type === 'sent') {
        query.from = address;
      } else if (type === 'received') {
        query.to = address;
      } else {
        query.$or = [{ from: address }, { to: address }];
      }

      const skip = (parseInt(page) - 1) * parseInt(limit);

      const [transactions, total] = await Promise.all([
        Transaction.find(query)
          .sort({ timestamp: -1 })
          .skip(skip)
          .limit(parseInt(limit))
          .lean()
          .exec(),
        Transaction.countDocuments(query),
      ]);

      res.json({
        success: true,
        data: transactions,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit)),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/transactions/stats/general
 * @desc    Get transaction statistics
 * @access  Public
 */
router.get('/stats/general', async (req, res, next) => {
  try {
    const { timeRange = 24 } = req.query;
    const since = new Date(Date.now() - parseInt(timeRange) * 60 * 60 * 1000);

    const [
      totalCount,
      recentCount,
      avgValue,
      totalVolume,
      statusBreakdown,
    ] = await Promise.all([
      Transaction.countDocuments(),
      Transaction.countDocuments({ timestamp: { $gte: since } }),
      Transaction.aggregate([
        { $group: { _id: null, avg: { $avg: '$valueInEther' } } },
      ]),
      Transaction.aggregate([
        { $group: { _id: null, total: { $sum: '$valueInEther' } } },
      ]),
      Transaction.aggregate([
        { $match: { timestamp: { $gte: since } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    res.json({
      success: true,
      data: {
        totalTransactions: totalCount,
        recentTransactions: recentCount,
        timeRange: `${timeRange} hours`,
        averageValue: avgValue[0]?.avg || 0,
        totalVolume: totalVolume[0]?.total || 0,
        byStatus: statusBreakdown.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/v1/transactions/:hash/enrich
 * @desc    Enrich transaction with additional details
 * @access  Public
 */
router.post(
  '/:hash/enrich',
  [
    param('hash').isLength({ min: 66, max: 66 }).withMessage('Invalid transaction hash'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const enriched = await transactionEnrichment.enrichTransaction(req.params.hash);
      
      res.json({
        success: true,
        data: enriched,
        message: 'Transaction enriched successfully',
      });
    } catch (error) {
      logger.error('Error enriching transaction:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to enrich transaction',
      });
    }
  }
);

/**
 * @route   POST /api/v1/transactions/enrich/batch
 * @desc    Batch enrich multiple transactions
 * @access  Public
 */
router.post(
  '/enrich/batch',
  [
    body('hashes').isArray({ min: 1, max: 50 }).withMessage('Hashes must be an array (1-50 items)'),
    body('hashes.*').isLength({ min: 66, max: 66 }).withMessage('Invalid transaction hash'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const { hashes } = req.body;
      const results = await transactionEnrichment.enrichBatch(hashes);
      
      res.json({
        success: true,
        data: results,
        summary: {
          total: results.length,
          successful: results.filter(r => r.success).length,
          failed: results.filter(r => !r.success).length,
        },
      });
    } catch (error) {
      logger.error('Error in batch enrichment:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to batch enrich transactions',
      });
    }
  }
);

module.exports = router;
