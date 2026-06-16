/**
 * Graph Analysis Routes
 * API endpoints for wallet graph analysis and relationship queries
 */

const express = require('express');
const router = express.Router();
const graphAnalyzer = require('../services/graphAnalyzer');
const WalletRelationship = require('../models/WalletRelationship');
const { authenticate, optionalAuth, hasPermission } = require('../middleware/auth');
const logger = require('../utils/logger');

/**
 * GET /api/graph/wallet/:address
 * Get transaction graph for a wallet
 */
router.get('/wallet/:address', optionalAuth, async (req, res) => {
  try {
    const { address } = req.params;
    const { chainId = 137, depth = 2 } = req.query;

    if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return res.status(400).json({
        success: false,
        error: 'Valid wallet address required',
      });
    }

    const graph = await graphAnalyzer.buildWalletGraph(
      address,
      parseInt(chainId),
      Math.min(parseInt(depth), 3) // Limit depth to 3
    );

    res.json({
      success: true,
      data: graph,
    });
  } catch (error) {
    logger.error('Graph fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to build wallet graph',
    });
  }
});

/**
 * GET /api/graph/relationships/:address
 * Get all relationships for a wallet
 */
router.get('/relationships/:address', optionalAuth, async (req, res) => {
  try {
    const { address } = req.params;
    const { chainId = 137, direction = 'both', limit = 50 } = req.query;

    const relationships = await WalletRelationship.getWalletRelationships(
      address,
      parseInt(chainId),
      direction
    );

    // Calculate summary statistics
    const stats = {
      totalRelationships: relationships.length,
      totalTransactions: relationships.reduce((sum, r) => sum + r.transactionCount, 0),
      totalValue: relationships.reduce((sum, r) => sum + r.totalValueInEther, 0),
      bidirectionalCount: relationships.filter(r => r.isBidirectional).length,
      highRiskCount: relationships.filter(r => r.riskScore >= 50).length,
    };

    res.json({
      success: true,
      data: {
        address: address.toLowerCase(),
        chainId: parseInt(chainId),
        relationships: relationships.slice(0, parseInt(limit)),
        stats,
      },
    });
  } catch (error) {
    logger.error('Relationships fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch relationships',
    });
  }
});

/**
 * GET /api/graph/circular-flows
 * Detect circular fund flows
 */
router.get('/circular-flows', authenticate, hasPermission('view_analytics'), async (req, res) => {
  try {
    const { chainId = 137, minValue = 1, maxHops = 5 } = req.query;

    const cycles = await graphAnalyzer.detectCircularFlows(
      parseInt(chainId),
      parseFloat(minValue),
      parseInt(maxHops)
    );

    res.json({
      success: true,
      data: {
        chainId: parseInt(chainId),
        cyclesFound: cycles.length,
        cycles: cycles.slice(0, 20), // Limit response
      },
    });
  } catch (error) {
    logger.error('Circular flow detection error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to detect circular flows',
    });
  }
});

/**
 * GET /api/graph/clusters
 * Get wallet clusters
 */
router.get('/clusters', authenticate, hasPermission('view_analytics'), async (req, res) => {
  try {
    const { chainId = 137, minTransactions = 5 } = req.query;

    const clusters = await graphAnalyzer.clusterWallets(
      parseInt(chainId),
      parseInt(minTransactions)
    );

    res.json({
      success: true,
      data: {
        chainId: parseInt(chainId),
        clusterCount: clusters.length,
        clusters: clusters.slice(0, 50),
      },
    });
  } catch (error) {
    logger.error('Cluster analysis error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to analyze clusters',
    });
  }
});

/**
 * GET /api/graph/mixers
 * Detect potential mixer patterns
 */
router.get('/mixers', authenticate, hasPermission('view_analytics'), async (req, res) => {
  try {
    const { chainId = 137 } = req.query;

    const mixers = await graphAnalyzer.detectMixerPatterns(parseInt(chainId));

    res.json({
      success: true,
      data: {
        chainId: parseInt(chainId),
        potentialMixers: mixers.length,
        mixers,
      },
    });
  } catch (error) {
    logger.error('Mixer detection error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to detect mixers',
    });
  }
});

/**
 * GET /api/graph/trace/:address
 * Trace fund flow from a wallet
 */
router.get('/trace/:address', authenticate, hasPermission('view_analytics'), async (req, res) => {
  try {
    const { address } = req.params;
    const { chainId = 137, maxDepth = 3 } = req.query;

    const flowAnalysis = await graphAnalyzer.traceFundFlow(
      address,
      parseInt(chainId),
      Math.min(parseInt(maxDepth), 5)
    );

    res.json({
      success: true,
      data: flowAnalysis,
    });
  } catch (error) {
    logger.error('Fund trace error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to trace fund flow',
    });
  }
});

/**
 * POST /api/graph/analyze
 * Run full graph analysis
 */
router.post('/analyze', authenticate, hasPermission('view_analytics'), async (req, res) => {
  try {
    const { chainId = 137 } = req.body;

    const results = await graphAnalyzer.runFullAnalysis(parseInt(chainId));

    res.json({
      success: true,
      data: results,
    });
  } catch (error) {
    logger.error('Full analysis error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to run full analysis',
    });
  }
});

/**
 * GET /api/graph/stats
 * Get graph statistics
 */
router.get('/stats', optionalAuth, async (req, res) => {
  try {
    const { chainId = 137 } = req.query;

    const [
      totalRelationships,
      bidirectionalCount,
      highRiskCount,
      clusterCount,
    ] = await Promise.all([
      WalletRelationship.countDocuments({ chainId: parseInt(chainId) }),
      WalletRelationship.countDocuments({ chainId: parseInt(chainId), isBidirectional: true }),
      WalletRelationship.countDocuments({ chainId: parseInt(chainId), riskScore: { $gte: 50 } }),
      WalletRelationship.distinct('clusterId', { chainId: parseInt(chainId) }),
    ]);

    // Get top relationship types
    const typeDistribution = await WalletRelationship.aggregate([
      { $match: { chainId: parseInt(chainId) } },
      { $group: { _id: '$relationshipType', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    res.json({
      success: true,
      data: {
        chainId: parseInt(chainId),
        totalRelationships,
        bidirectionalCount,
        highRiskCount,
        clusterCount: clusterCount.length,
        typeDistribution: typeDistribution.reduce((acc, t) => {
          acc[t._id] = t.count;
          return acc;
        }, {}),
      },
    });
  } catch (error) {
    logger.error('Graph stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch graph statistics',
    });
  }
});

module.exports = router;
