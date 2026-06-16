const express = require('express');
const router = express.Router();
const { query, param, body } = require('express-validator');
const validate = require('../middleware/validator');
const Alert = require('../models/Alert');
const alertService = require('../services/alertService');

/**
 * @route   GET /api/v1/alerts
 * @desc    Get alerts with filters
 * @access  Public
 */
router.get(
  '/',
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('severity').optional().isIn(['low', 'medium', 'high', 'critical']),
    query('status').optional().isIn(['new', 'acknowledged', 'investigating', 'resolved', 'false_positive']),
    query('type').optional().isString(),
    query('walletAddress').optional().isEthereumAddress(),
    validate,
  ],
  async (req, res, next) => {
    try {
      const filters = {
        walletAddress: req.query.walletAddress,
        type: req.query.type,
        severity: req.query.severity,
        status: req.query.status,
        startDate: req.query.startDate,
        endDate: req.query.endDate,
      };

      const options = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 50,
        sort: req.query.sort || '-createdAt',
      };

      const result = await alertService.getAlerts(filters, options);

      res.json({
        success: true,
        data: result.alerts,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/alerts/:alertId
 * @desc    Get alert by ID
 * @access  Public
 */
router.get(
  '/:alertId',
  [
    param('alertId').isString().withMessage('Invalid alert ID'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const alert = await Alert.findOne({ alertId: req.params.alertId })
        .populate('triggerTransaction')
        .exec();

      if (!alert) {
        return res.status(404).json({
          success: false,
          error: 'Alert not found',
        });
      }

      res.json({
        success: true,
        data: alertService.formatAlert(alert),
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   PATCH /api/v1/alerts/:alertId/acknowledge
 * @desc    Acknowledge an alert
 * @access  Public
 */
router.patch(
  '/:alertId/acknowledge',
  [
    param('alertId').isString(),
    body('acknowledgedBy').optional().isString(),
    validate,
  ],
  async (req, res, next) => {
    try {
      const alert = await Alert.findOne({ alertId: req.params.alertId }).exec();

      if (!alert) {
        return res.status(404).json({
          success: false,
          error: 'Alert not found',
        });
      }

      await alert.acknowledge(req.body.acknowledgedBy || 'System');

      res.json({
        success: true,
        data: alert,
        message: 'Alert acknowledged successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   PATCH /api/v1/alerts/:alertId/resolve
 * @desc    Resolve an alert
 * @access  Public
 */
router.patch(
  '/:alertId/resolve',
  [
    param('alertId').isString(),
    body('resolution').isString().withMessage('Resolution is required'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const alert = await Alert.findOne({ alertId: req.params.alertId }).exec();

      if (!alert) {
        return res.status(404).json({
          success: false,
          error: 'Alert not found',
        });
      }

      await alert.resolve(req.body.resolution);

      res.json({
        success: true,
        data: alert,
        message: 'Alert resolved successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/alerts/stats/general
 * @desc    Get alert statistics
 * @access  Public
 */
router.get('/stats/general', async (req, res, next) => {
  try {
    const timeRange = parseInt(req.query.timeRange) || 24;
    const stats = await alertService.getAlertStats(timeRange);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/v1/alerts/feed
 * @desc    Stream live alerts in real-time using Server-Sent Events (SSE)
 * @access  Public
 */
router.get('/feed', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  const alertHandler = (alert) => {
    res.write(`data: ${JSON.stringify(alert)}\n\n`);
  };

  alertService.on('alert', alertHandler);

  // Send a heartbeat every 15 seconds to prevent browser timeouts
  const heartbeatInterval = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 15000);

  req.on('close', () => {
    alertService.off('alert', alertHandler);
    clearInterval(heartbeatInterval);
    res.end();
  });
});

module.exports = router;

