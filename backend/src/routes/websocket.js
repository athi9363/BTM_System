/**
 * WebSocket Monitor Management Routes
 * 
 * Endpoints for controlling and monitoring the WebSocket blockchain monitor
 */

const express = require('express');
const router = express.Router();
const websocketMonitor = require('../services/websocketMonitor');
const logger = require('../utils/logger');
const { authenticate } = require('../middleware/auth');

/**
 * @route   GET /api/v1/websocket/status
 * @desc    Get WebSocket monitor status and statistics
 * @access  Public
 */
router.get('/status', async (req, res) => {
  try {
    const stats = websocketMonitor.getStats();
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    logger.error('Error getting WebSocket status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get WebSocket status'
    });
  }
});

/**
 * @route   POST /api/v1/websocket/start
 * @desc    Start the WebSocket monitor
 * @access  Public
 */
router.post('/start', authenticate, async (req, res) => {
  try {
    await websocketMonitor.start();
    
    res.json({
      success: true,
      message: 'WebSocket monitor started successfully'
    });
  } catch (error) {
    logger.error('Error starting WebSocket monitor:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to start WebSocket monitor'
    });
  }
});

/**
 * @route   POST /api/v1/websocket/stop
 * @desc    Stop the WebSocket monitor
 * @access  Public
 */
router.post('/stop', authenticate, async (req, res) => {
  try {
    await websocketMonitor.stop();
    
    res.json({
      success: true,
      message: 'WebSocket monitor stopped successfully'
    });
  } catch (error) {
    logger.error('Error stopping WebSocket monitor:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to stop WebSocket monitor'
    });
  }
});

/**
 * @route   GET /api/v1/websocket/watchlist
 * @desc    Get current watchlist
 * @access  Public
 */
router.get('/watchlist', authenticate, async (req, res) => {
  try {
    const watchlist = websocketMonitor.getWatchlist();
    
    res.json({
      success: true,
      data: {
        addresses: watchlist,
        count: watchlist.length
      }
    });
  } catch (error) {
    logger.error('Error getting watchlist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get watchlist'
    });
  }
});

/**
 * @route   POST /api/v1/websocket/watchlist
 * @desc    Add address to watchlist
 * @access  Public
 * @body    { address: "0x..." }
 */
router.post('/watchlist', authenticate, async (req, res) => {
  try {
    const { address } = req.body;
    
    if (!address || !address.match(/^0x[a-fA-F0-9]{40}$/)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid Ethereum address format'
      });
    }
    
    const added = websocketMonitor.addToWatchlist(address);
    
    res.json({
      success: true,
      message: `Address ${address} added to watchlist`,
      data: {
        address,
        watchlistSize: websocketMonitor.getWatchlist().length
      }
    });
  } catch (error) {
    logger.error('Error adding to watchlist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add address to watchlist'
    });
  }
});

/**
 * @route   DELETE /api/v1/websocket/watchlist/:address
 * @desc    Remove address from watchlist
 * @access  Public
 */
router.delete('/watchlist/:address', authenticate, async (req, res) => {
  try {
    const { address } = req.params;
    
    if (!address || !address.match(/^0x[a-fA-F0-9]{40}$/)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid Ethereum address format'
      });
    }
    
    const removed = websocketMonitor.removeFromWatchlist(address);
    
    if (!removed) {
      return res.status(404).json({
        success: false,
        error: 'Address not found in watchlist'
      });
    }
    
    res.json({
      success: true,
      message: `Address ${address} removed from watchlist`,
      data: {
        address,
        watchlistSize: websocketMonitor.getWatchlist().length
      }
    });
  } catch (error) {
    logger.error('Error removing from watchlist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to remove address from watchlist'
    });
  }
});

/**
 * @route   PUT /api/v1/websocket/thresholds
 * @desc    Update monitoring thresholds
 * @access  Public
 * @body    { minValueEther?: number, highValueEther?: number, maxGasPrice?: number }
 */
router.put('/thresholds', authenticate, async (req, res) => {
  try {
    const { minValueEther, highValueEther, maxGasPrice } = req.body;
    
    const thresholds = {};
    
    if (minValueEther !== undefined) {
      if (typeof minValueEther !== 'number' || minValueEther < 0) {
        return res.status(400).json({
          success: false,
          error: 'minValueEther must be a positive number'
        });
      }
      thresholds.minValueEther = minValueEther;
    }
    
    if (highValueEther !== undefined) {
      if (typeof highValueEther !== 'number' || highValueEther < 0) {
        return res.status(400).json({
          success: false,
          error: 'highValueEther must be a positive number'
        });
      }
      thresholds.highValueEther = highValueEther;
    }
    
    if (maxGasPrice !== undefined) {
      if (typeof maxGasPrice !== 'number' || maxGasPrice < 0) {
        return res.status(400).json({
          success: false,
          error: 'maxGasPrice must be a positive number'
        });
      }
      thresholds.maxGasPrice = maxGasPrice;
    }
    
    if (Object.keys(thresholds).length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No valid thresholds provided'
      });
    }
    
    websocketMonitor.updateThresholds(thresholds);
    
    res.json({
      success: true,
      message: 'Thresholds updated successfully',
      data: thresholds
    });
  } catch (error) {
    logger.error('Error updating thresholds:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update thresholds'
    });
  }
});

module.exports = router;
