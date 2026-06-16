/**
 * Graph Analysis Service
 * Analyzes wallet transaction graphs to detect clusters, circular flows, and suspicious patterns
 */

const WalletRelationship = require('../models/WalletRelationship');
const WalletProfile = require('../models/WalletProfile');
const Alert = require('../models/Alert');
const logger = require('../utils/logger');

class GraphAnalyzer {
  constructor() {
    this.clusterCounter = 0;
  }

  /**
   * Build transaction graph for a specific wallet
   * Returns nodes (wallets) and edges (transactions)
   */
  async buildWalletGraph(address, chainId, depth = 2) {
    const normalizedAddress = address.toLowerCase();
    const visited = new Set();
    const nodes = new Map();
    const edges = [];

    await this.traverseGraph(normalizedAddress, chainId, depth, visited, nodes, edges);

    return {
      centerNode: normalizedAddress,
      nodes: Array.from(nodes.values()),
      edges,
      statistics: this.calculateGraphStats(nodes, edges),
    };
  }

  /**
   * Recursively traverse the graph
   */
  async traverseGraph(address, chainId, depth, visited, nodes, edges) {
    if (depth <= 0 || visited.has(address)) return;
    visited.add(address);

    // Get wallet profile
    const profile = await WalletProfile.findOne({ address, chainId });
    nodes.set(address, {
      address,
      label: profile?.label || this.shortenAddress(address),
      type: profile?.type || 'unknown',
      riskScore: profile?.riskScore || 0,
      transactionCount: profile?.transactionCount || 0,
      tags: profile?.tags || [],
    });

    // Get relationships
    const relationships = await WalletRelationship.getWalletRelationships(address, chainId);

    for (const rel of relationships) {
      const otherAddress = rel.from === address ? rel.to : rel.from;
      
      edges.push({
        from: rel.from,
        to: rel.to,
        weight: rel.transactionCount,
        value: rel.totalValueInEther,
        type: rel.relationshipType,
        riskScore: rel.riskScore,
        isBidirectional: rel.isBidirectional,
      });

      // Recursively traverse
      if (!visited.has(otherAddress)) {
        await this.traverseGraph(otherAddress, chainId, depth - 1, visited, nodes, edges);
      }
    }
  }

  /**
   * Calculate graph statistics
   */
  calculateGraphStats(nodes, edges) {
    const nodeCount = nodes.size;
    const edgeCount = edges.length;
    
    // Calculate degree centrality
    const inDegree = new Map();
    const outDegree = new Map();

    for (const edge of edges) {
      outDegree.set(edge.from, (outDegree.get(edge.from) || 0) + 1);
      inDegree.set(edge.to, (inDegree.get(edge.to) || 0) + 1);
    }

    // Find hubs (high out-degree)
    const hubs = Array.from(outDegree.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([addr, degree]) => ({ address: addr, outDegree: degree }));

    // Find authorities (high in-degree)
    const authorities = Array.from(inDegree.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([addr, degree]) => ({ address: addr, inDegree: degree }));

    // Calculate density
    const maxEdges = nodeCount * (nodeCount - 1);
    const density = maxEdges > 0 ? edgeCount / maxEdges : 0;

    return {
      nodeCount,
      edgeCount,
      density,
      hubs,
      authorities,
      averageDegree: nodeCount > 0 ? (2 * edgeCount) / nodeCount : 0,
    };
  }

  /**
   * Detect circular fund flows (potential money laundering)
   * Uses DFS to find cycles in the transaction graph
   */
  async detectCircularFlows(chainId, minValue = 1, maxHops = 5) {
    const cycles = [];
    const relationships = await WalletRelationship.find({
      chainId,
      totalValueInEther: { $gte: minValue },
      isBidirectional: true,
    }).limit(1000);

    // Build adjacency list
    const graph = new Map();
    for (const rel of relationships) {
      if (!graph.has(rel.from)) graph.set(rel.from, []);
      graph.get(rel.from).push({
        to: rel.to,
        value: rel.totalValueInEther,
        count: rel.transactionCount,
      });
    }

    // Find cycles using DFS
    const visited = new Set();
    const path = [];

    const dfs = (node, start, depth) => {
      if (depth > maxHops) return;
      
      const neighbors = graph.get(node) || [];
      for (const neighbor of neighbors) {
        if (neighbor.to === start && path.length >= 2) {
          // Found a cycle
          cycles.push({
            path: [...path, node],
            totalValue: path.reduce((sum, n) => {
              const edges = graph.get(n) || [];
              const edge = edges.find(e => path.includes(e.to) || e.to === start);
              return sum + (edge?.value || 0);
            }, 0),
          });
        } else if (!path.includes(neighbor.to)) {
          path.push(node);
          dfs(neighbor.to, start, depth + 1);
          path.pop();
        }
      }
    };

    // Start DFS from each node
    for (const [node] of graph) {
      if (!visited.has(node)) {
        dfs(node, node, 0);
        visited.add(node);
      }
    }

    // Sort by value and deduplicate
    const uniqueCycles = this.deduplicateCycles(cycles);
    uniqueCycles.sort((a, b) => b.totalValue - a.totalValue);

    // Create alerts for significant cycles
    for (const cycle of uniqueCycles.slice(0, 10)) {
      if (cycle.totalValue >= 100) {
        await this.createCircularFlowAlert(cycle, chainId);
      }
    }

    return uniqueCycles.slice(0, 50);
  }

  /**
   * Deduplicate cycles (same cycle can be found from different starting points)
   */
  deduplicateCycles(cycles) {
    const seen = new Set();
    return cycles.filter(cycle => {
      const normalized = [...cycle.path].sort().join('-');
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }

  /**
   * Cluster wallets using Union-Find (Disjoint Set)
   * Wallets that transact frequently are grouped together
   */
  async clusterWallets(chainId, minTransactions = 5) {
    const relationships = await WalletRelationship.find({
      chainId,
      transactionCount: { $gte: minTransactions },
    });

    // Union-Find data structure
    const parent = new Map();
    const rank = new Map();

    const find = (x) => {
      if (!parent.has(x)) {
        parent.set(x, x);
        rank.set(x, 0);
      }
      if (parent.get(x) !== x) {
        parent.set(x, find(parent.get(x))); // Path compression
      }
      return parent.get(x);
    };

    const union = (x, y) => {
      const rootX = find(x);
      const rootY = find(y);
      if (rootX === rootY) return;

      // Union by rank
      if (rank.get(rootX) < rank.get(rootY)) {
        parent.set(rootX, rootY);
      } else if (rank.get(rootX) > rank.get(rootY)) {
        parent.set(rootY, rootX);
      } else {
        parent.set(rootY, rootX);
        rank.set(rootX, rank.get(rootX) + 1);
      }
    };

    // Group related wallets
    for (const rel of relationships) {
      // Only cluster if relationship is strong
      if (rel.transactionCount >= minTransactions || rel.isBidirectional) {
        union(rel.from, rel.to);
      }
    }

    // Build clusters
    const clusters = new Map();
    for (const [wallet] of parent) {
      const root = find(wallet);
      if (!clusters.has(root)) {
        clusters.set(root, {
          id: `cluster_${++this.clusterCounter}`,
          members: [],
          totalTransactions: 0,
          totalValue: 0,
        });
      }
      clusters.get(root).members.push(wallet);
    }

    // Calculate cluster statistics
    const clusterList = [];
    for (const [, cluster] of clusters) {
      if (cluster.members.length >= 2) {
        // Get relationships within cluster
        for (const rel of relationships) {
          if (cluster.members.includes(rel.from) && cluster.members.includes(rel.to)) {
            cluster.totalTransactions += rel.transactionCount;
            cluster.totalValue += rel.totalValueInEther;
          }
        }

        clusterList.push(cluster);

        // Update relationships with cluster ID
        await WalletRelationship.updateMany(
          {
            chainId,
            $or: [
              { from: { $in: cluster.members } },
              { to: { $in: cluster.members } },
            ],
          },
          { clusterId: cluster.id }
        );
      }
    }

    // Sort by size
    clusterList.sort((a, b) => b.members.length - a.members.length);

    logger.info(`Found ${clusterList.length} clusters with 2+ members`);
    return clusterList;
  }

  /**
   * Detect mixer/tumbler patterns
   * Characteristics: many inputs from different addresses, many outputs to different addresses
   */
  async detectMixerPatterns(chainId) {
    const potentialMixers = [];

    // Find wallets with high in-degree and out-degree but low overlap
    const relationships = await WalletRelationship.aggregate([
      { $match: { chainId } },
      {
        $group: {
          _id: '$from',
          outCount: { $sum: 1 },
          outValue: { $sum: '$totalValueInEther' },
          destinations: { $push: '$to' },
        },
      },
      { $match: { outCount: { $gte: 10 } } },
    ]);

    for (const wallet of relationships) {
      // Check incoming transactions
      const incoming = await WalletRelationship.aggregate([
        { $match: { chainId, to: wallet._id } },
        {
          $group: {
            _id: null,
            inCount: { $sum: 1 },
            inValue: { $sum: '$totalValueInEther' },
            sources: { $push: '$from' },
          },
        },
      ]);

      if (incoming.length > 0 && incoming[0].inCount >= 10) {
        const sources = new Set(incoming[0].sources);
        const destinations = new Set(wallet.destinations);
        
        // Check if sources and destinations have low overlap (mixer behavior)
        const intersection = [...sources].filter(x => destinations.has(x));
        const overlapRatio = intersection.length / Math.max(sources.size, destinations.size);

        if (overlapRatio < 0.1) {
          potentialMixers.push({
            address: wallet._id,
            inCount: incoming[0].inCount,
            outCount: wallet.outCount,
            inValue: incoming[0].inValue,
            outValue: wallet.outValue,
            overlapRatio,
            riskScore: 80 + (1 - overlapRatio) * 20,
          });
        }
      }
    }

    // Sort by risk
    potentialMixers.sort((a, b) => b.riskScore - a.riskScore);

    // Create alerts for top mixers
    for (const mixer of potentialMixers.slice(0, 5)) {
      await this.createMixerAlert(mixer, chainId);
    }

    return potentialMixers;
  }

  /**
   * Analyze fund flow from a source wallet
   */
  async traceFundFlow(sourceAddress, chainId, maxDepth = 3) {
    const normalizedSource = sourceAddress.toLowerCase();
    const flows = [];
    const visited = new Set();

    const trace = async (address, depth, path, value) => {
      if (depth > maxDepth || visited.has(address)) return;
      visited.add(address);

      const outgoing = await WalletRelationship.find({
        from: address,
        chainId,
      }).sort({ totalValueInEther: -1 }).limit(10);

      for (const rel of outgoing) {
        const newPath = [...path, {
          from: address,
          to: rel.to,
          value: rel.totalValueInEther,
          count: rel.transactionCount,
        }];

        flows.push({
          path: newPath,
          depth: depth + 1,
          totalValue: rel.totalValueInEther,
          destination: rel.to,
        });

        await trace(rel.to, depth + 1, newPath, rel.totalValueInEther);
      }
    };

    await trace(normalizedSource, 0, [], 0);

    return {
      source: normalizedSource,
      flows: flows.slice(0, 100),
      totalFlows: flows.length,
      maxDepthReached: maxDepth,
    };
  }

  /**
   * Create alert for circular flow detection
   */
  async createCircularFlowAlert(cycle, chainId) {
    const existing = await Alert.findOne({
      alertType: 'CIRCULAR_FLOW',
      'metadata.pathHash': this.hashPath(cycle.path),
      resolved: false,
    });

    if (!existing) {
      await Alert.create({
        alertType: 'CIRCULAR_FLOW',
        severity: cycle.totalValue >= 1000 ? 'critical' : 'high',
        title: `Circular Fund Flow Detected (${cycle.path.length} wallets)`,
        description: `Circular transaction pattern detected involving ${cycle.path.length} wallets with total value of ${cycle.totalValue.toFixed(2)} MATIC`,
        walletAddress: cycle.path[0],
        chainId,
        metadata: {
          pathHash: this.hashPath(cycle.path),
          path: cycle.path,
          totalValue: cycle.totalValue,
          walletCount: cycle.path.length,
        },
      });
      logger.warn(`Created alert for circular flow: ${cycle.path.length} wallets, ${cycle.totalValue.toFixed(2)} MATIC`);
    }
  }

  /**
   * Create alert for mixer pattern detection
   */
  async createMixerAlert(mixer, chainId) {
    const existing = await Alert.findOne({
      alertType: 'MIXER_PATTERN',
      walletAddress: mixer.address,
      resolved: false,
    });

    if (!existing) {
      await Alert.create({
        alertType: 'MIXER_PATTERN',
        severity: 'critical',
        title: `Potential Mixer/Tumbler Detected`,
        description: `Wallet shows mixer-like behavior: ${mixer.inCount} unique sources, ${mixer.outCount} unique destinations, only ${(mixer.overlapRatio * 100).toFixed(1)}% overlap`,
        walletAddress: mixer.address,
        chainId,
        metadata: {
          inCount: mixer.inCount,
          outCount: mixer.outCount,
          inValue: mixer.inValue,
          outValue: mixer.outValue,
          overlapRatio: mixer.overlapRatio,
          riskScore: mixer.riskScore,
        },
      });
      logger.warn(`Created alert for potential mixer: ${mixer.address}`);
    }
  }

  /**
   * Helper to shorten address for display
   */
  shortenAddress(address) {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  /**
   * Hash a path for deduplication
   */
  hashPath(path) {
    return [...path].sort().join('-');
  }

  /**
   * Run full graph analysis for a chain
   */
  async runFullAnalysis(chainId) {
    logger.info(`Starting full graph analysis for chain ${chainId}`);
    const results = {
      timestamp: new Date(),
      chainId,
    };

    try {
      // Cluster wallets
      results.clusters = await this.clusterWallets(chainId);
      logger.info(`Found ${results.clusters.length} wallet clusters`);

      // Detect circular flows
      results.circularFlows = await this.detectCircularFlows(chainId);
      logger.info(`Found ${results.circularFlows.length} circular flows`);

      // Detect mixers
      results.potentialMixers = await this.detectMixerPatterns(chainId);
      logger.info(`Found ${results.potentialMixers.length} potential mixers`);

      results.success = true;
    } catch (error) {
      logger.error('Graph analysis failed:', error);
      results.success = false;
      results.error = error.message;
    }

    return results;
  }
}

module.exports = new GraphAnalyzer();
