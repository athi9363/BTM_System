const express = require('express');
const router = express.Router();
const { query, param } = require('express-validator');
const validate = require('../middleware/validator');
const WalletProfile = require('../models/WalletProfile');
const RiskScore = require('../models/RiskScore');
const Transaction = require('../models/Transaction');
const riskAnalyzer = require('../services/riskAnalyzer');
const logger = require('../utils/logger');

/**
 * @route   GET /api/v1/wallets/:address
 * @desc    Get wallet profile
 * @access  Public
 */
router.get(
  '/:address',
  [
    param('address').isEthereumAddress().withMessage('Invalid wallet address'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const address = req.params.address.toLowerCase();
      
      let profile = await WalletProfile.findOne({ address }).exec();

      if (!profile) {
        // Try to create profile if wallet has transactions
        profile = await riskAnalyzer.createWalletProfile(address);
        
        if (!profile) {
          return res.status(404).json({
            success: false,
            error: 'Wallet not found or has no transaction history',
          });
        }
      }

      // Get latest risk score
      const latestRiskScore = await RiskScore.getLatestScore(address);

      res.json({
        success: true,
        data: {
          profile,
          latestRiskScore,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   POST /api/v1/wallets/:address/analyze
 * @desc    Analyze wallet and calculate risk score
 * @access  Public
 */
router.post(
  '/:address/analyze',
  [
    param('address').isEthereumAddress().withMessage('Invalid wallet address'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const address = req.params.address.toLowerCase();
      
      logger.info(`Analyzing wallet: ${address}`);
      const result = await riskAnalyzer.analyzeWallet(address);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/wallets/:address/risk-history
 * @desc    Get wallet risk score history
 * @access  Public
 */
router.get(
  '/:address/risk-history',
  [
    param('address').isEthereumAddress().withMessage('Invalid wallet address'),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    validate,
  ],
  async (req, res, next) => {
    try {
      const address = req.params.address.toLowerCase();
      const limit = parseInt(req.query.limit) || 30;

      const history = await RiskScore.getScoreHistory(address, limit);

      res.json({
        success: true,
        data: history,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/wallets/:address/sar
 * @desc    Export printable SAR HTML report for a wallet
 * @access  Public
 */
router.get(
  '/:address/sar',
  [
    param('address').isEthereumAddress().withMessage('Invalid wallet address'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const address = req.params.address.toLowerCase();
      const sarGenerator = require('../services/sarGenerator');
      
      const html = await sarGenerator.generateReportHTML(address);
      
      res.setHeader('Content-Type', 'text/html');
      res.send(html);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/wallets
 * @desc    Get wallets with filters
 * @access  Public
 */
router.get(
  '/',
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('riskLevel').optional().isIn(['low', 'medium', 'high', 'critical']),
    query('minRiskScore').optional().isInt({ min: 0, max: 100 }),
    query('isFlagged').optional().isBoolean(),
    validate,
  ],
  async (req, res, next) => {
    try {
      const {
        page = 1,
        limit = 20,
        riskLevel,
        minRiskScore,
        isFlagged,
        sort = '-currentRiskScore',
      } = req.query;

      const query = {};
      
      if (riskLevel) query.riskLevel = riskLevel;
      if (minRiskScore) query.currentRiskScore = { $gte: parseInt(minRiskScore) };
      if (isFlagged !== undefined) query.isFlagged = isFlagged === 'true';

      const skip = (parseInt(page) - 1) * parseInt(limit);

      const [wallets, total] = await Promise.all([
        WalletProfile.find(query)
          .sort(sort)
          .skip(skip)
          .limit(parseInt(limit))
          .lean()
          .exec(),
        WalletProfile.countDocuments(query),
      ]);

      res.json({
        success: true,
        data: wallets,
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
 * @route   GET /api/v1/wallets/stats/general
 * @desc    Get wallet statistics
 * @access  Public
 */
router.get('/stats/general', async (req, res, next) => {
  try {
    const [
      totalWallets,
      byRiskLevel,
      flaggedCount,
      highRiskCount,
    ] = await Promise.all([
      WalletProfile.countDocuments(),
      WalletProfile.aggregate([
        { $group: { _id: '$riskLevel', count: { $sum: 1 } } },
      ]),
      WalletProfile.countDocuments({ isFlagged: true }),
      WalletProfile.countDocuments({ currentRiskScore: { $gte: 70 } }),
    ]);

    res.json({
      success: true,
      data: {
        totalWallets,
        flaggedWallets: flaggedCount,
        highRiskWallets: highRiskCount,
        byRiskLevel: byRiskLevel.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
