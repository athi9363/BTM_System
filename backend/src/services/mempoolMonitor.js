  
  
  /**
 * Mempool Monitor Service
 * Monitors pending transactions in real-time using WebSocket
 * Analyzes transactions before they're confirmed on-chain
 */

const { ethers } = require('ethers');
const logger = require('../utils/logger');
const PendingTransaction = require('../models/PendingTransaction');
const alertService = require('./alertService');

// Configuration
const PENDING_TX_THRESHOLD = parseFloat(process.env.PENDING_TX_THRESHOLD) || 50; // 50 ETH/MATIC
const MAX_PENDING_AGE_MS = 30 * 60 * 1000; // 30 minutes max age for pending txs
const DEDUP_WINDOW_MS = 5000; // 5 second deduplication window

class MempoolMonitor {
  constructor() {
    this.isRunning = false;
    this.wsProvider = null;
    this.processedHashes = new Map(); // Hash -> timestamp for deduplication
    this.pendingCount = 0;
    this.stats = {
      received: 0,
      processed: 0,
      duplicates: 0,
      errors: 0,
      alerts: 0,
    };
    
    // Cleanup old hashes periodically
    this.cleanupInterval = null;
  }

  /**
   * Initialize WebSocket connection for mempool monitoring
   * @param {string} wsUrl - WebSocket RPC URL
   * @param {string} chainId - Chain identifier
   */
  async start(wsUrl, chainId = 137) {
    if (this.isRunning) {
      logger.warn('Mempool monitor already running');
      return;
    }

    try {
      this.chainId = chainId;
      this.wsProvider = new ethers.WebSocketProvider(wsUrl);
      
      // Wait for connection
      await this.wsProvider.ready;
      logger.info(`🔌 Mempool monitor connected to WebSocket (Chain ${chainId})`);

      // Subscribe to pending transactions
      this.wsProvider.on('pending', async (txHash) => {
        await this.handlePendingTransaction(txHash);
      });

      // Handle WebSocket errors
      this.wsProvider.websocket.on('error', (error) => {
        logger.error('Mempool WebSocket error:', error.message);
        this.stats.errors++;
      });

      // Handle WebSocket close
      this.wsProvider.websocket.on('close', () => {
        logger.warn('Mempool WebSocket closed. Attempting reconnect...');
        this.isRunning = false;
        setTimeout(() => this.start(wsUrl, chainId), 5000);
      });

      // Start cleanup interval for processed hashes
      this.cleanupInterval = setInterval(() => this.cleanupProcessedHashes(), 60000);

      this.isRunning = true;
      logger.info('🚀 Mempool monitor started successfully');

    } catch (error) {
      logger.error('Failed to start mempool monitor:', error);
      throw error;
    }
  }

  /**
   * Handle incoming pending transaction
   * @param {string} txHash - Transaction hash
   */
  async handlePendingTransaction(txHash) {
    this.stats.received++;

    // Deduplication check
    if (this.isDuplicate(txHash)) {
      this.stats.duplicates++;
      return;
    }

    try {
      // Fetch full transaction details
      const tx = await this.wsProvider.getTransaction(txHash);
      
      if (!tx) {
        // Transaction may have been confirmed or dropped
        return;
      }

      this.stats.processed++;
      this.pendingCount++;

      // Parse transaction data
      const txData = {
        hash: tx.hash,
        from: tx.from?.toLowerCase(),
        to: tx.to?.toLowerCase() || null,
        value: tx.value.toString(),
        valueInEther: parseFloat(ethers.formatEther(tx.value)),
        gasPrice: tx.gasPrice?.toString() || tx.maxFeePerGas?.toString() || '0',
        gasLimit: Number(tx.gasLimit),
        nonce: Number(tx.nonce),
        data: tx.data,
        chainId: this.chainId,
        firstSeenAt: new Date(),
        status: 'pending',
      };

      // Analyze for suspicious patterns
      const analysis = await this.analyzePendingTransaction(txData);
      txData.riskFlags = analysis.flags;
      txData.riskScore = analysis.score;

      // Store in database
      await this.storePendingTransaction(txData);

      // Create alert if high risk
      if (analysis.score >= 70 || analysis.flags.length > 0) {
        await this.createPendingTxAlert(txData, analysis);
        this.stats.alerts++;
      }

      // Log high-value pending transactions
      if (txData.valueInEther >= PENDING_TX_THRESHOLD) {
        logger.info(`⏳ High-value pending tx: ${txData.valueInEther.toFixed(4)} from ${txData.from}`);
      }

    } catch (error) {
      this.stats.errors++;
      // Don't log every error as mempool can be noisy
      if (error.code !== 'TRANSACTION_REPLACED') {
        logger.debug(`Error processing pending tx ${txHash}: ${error.message}`);
      }
    }
  }

  /**
   * Analyze pending transaction for suspicious patterns
   * @param {Object} txData - Transaction data
   * @returns {Object} Analysis result with flags and score
   */
  async analyzePendingTransaction(txData) {
    const flags = [];
    let score = 0;

    // 1. Large value transfer
    if (txData.valueInEther >= PENDING_TX_THRESHOLD) {
      flags.push('LARGE_PENDING_TRANSFER');
      score += 30;
    }

    // 2. Contract deployment (no 'to' address)
    if (!txData.to) {
      flags.push('CONTRACT_DEPLOYMENT');
      score += 10;
    }

    // 3. High gas price (potential front-running)
    const gasPriceGwei = parseFloat(ethers.formatUnits(txData.gasPrice || '0', 'gwei'));
    if (gasPriceGwei > 500) {
      flags.push('HIGH_GAS_PRICE');
      score += 20;
    }

    // 4. Complex contract interaction (long input data)
    if (txData.data && txData.data.length > 1000) {
      flags.push('COMPLEX_CONTRACT_CALL');
      score += 10;
    }

    // 5. Check if sender is flagged
    const WalletProfile = require('../models/WalletProfile');
    const senderProfile = await WalletProfile.findOne({ address: txData.from });
    if (senderProfile?.isFlagged) {
      flags.push('FLAGGED_SENDER');
      score += 40;
    }

    // 6. Check if recipient is flagged
    if (txData.to) {
      const recipientProfile = await WalletProfile.findOne({ address: txData.to });
      if (recipientProfile?.isFlagged) {
        flags.push('FLAGGED_RECIPIENT');
        score += 40;
      }
    }

    // 7. Known malicious method signatures
    const methodId = txData.data?.substring(0, 10);
    const suspiciousMethods = [
      '0x095ea7b3', // approve (common in scams)
      '0xa22cb465', // setApprovalForAll
    ];
    if (suspiciousMethods.includes(methodId) && txData.valueInEther === 0) {
      flags.push('APPROVAL_TX');
      score += 15;
    }

    return {
      flags,
      score: Math.min(score, 100),
      analyzedAt: new Date(),
    };
  }

  /**
   * Store pending transaction in database
   */
  async storePendingTransaction(txData) {
    try {
      await PendingTransaction.findOneAndUpdate(
        { hash: txData.hash },
        txData,
        { upsert: true, new: true }
      );
    } catch (error) {
      if (error.code !== 11000) { // Ignore duplicate key errors
        logger.error('Error storing pending tx:', error.message);
      }
    }
  }

  /**
   * Create alert for suspicious pending transaction
   */
  async createPendingTxAlert(txData, analysis) {
    const severity = analysis.score >= 80 ? 'critical' : analysis.score >= 60 ? 'high' : 'medium';

    const titleParts = [
      'Pending TX',
      `${txData.from} -> ${txData.to || 'contract'}`,
      `value ${txData.valueInEther.toFixed(4)}`,
      `flags: ${analysis.flags.join(', ')}`,
    ];

    await alertService.createAlert({
      type: 'suspicious_pending_tx',
      severity,
      title: titleParts.join(' | '),
      description: `Pending transaction from ${txData.from} with value ${txData.valueInEther.toFixed(4)} flagged for: ${analysis.flags.join(', ')}`,
      walletAddress: txData.from,
      relatedTransactions: [txData.hash],
      metadata: {
        ...txData,
        analysis,
        status: 'pending',
      },
      chainId: txData.chainId,
    });
  }

  /**
   * Check if transaction hash was recently processed
   */
  isDuplicate(txHash) {
    const now = Date.now();
    const lastSeen = this.processedHashes.get(txHash);
    
    if (lastSeen && (now - lastSeen) < DEDUP_WINDOW_MS) {
      return true;
    }
    
    this.processedHashes.set(txHash, now);
    return false;
  }

  /**
   * Cleanup old entries from processed hashes map
   */
  cleanupProcessedHashes() {
    const now = Date.now();
    let cleaned = 0;
    
    for (const [hash, timestamp] of this.processedHashes) {
      if (now - timestamp > DEDUP_WINDOW_MS * 2) {
        this.processedHashes.delete(hash);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      logger.debug(`Cleaned ${cleaned} old hashes from dedup cache`);
    }
  }

  /**
   * Update pending transaction status when confirmed
   */
  async markConfirmed(txHash, blockNumber) {
    try {
      await PendingTransaction.findOneAndUpdate(
        { hash: txHash },
        {
          status: 'confirmed',
          confirmedAt: new Date(),
          blockNumber,
        }
      );
      this.pendingCount = Math.max(0, this.pendingCount - 1);
    } catch (error) {
      logger.error('Error marking tx confirmed:', error.message);
    }
  }

  /**
   * Cleanup stale pending transactions
   */
  async cleanupStalePending() {
    const cutoff = new Date(Date.now() - MAX_PENDING_AGE_MS);
    
    const result = await PendingTransaction.updateMany(
      {
        status: 'pending',
        firstSeenAt: { $lt: cutoff },
      },
      {
        status: 'dropped',
        droppedAt: new Date(),
      }
    );

    if (result.modifiedCount > 0) {
      logger.info(`Marked ${result.modifiedCount} stale pending txs as dropped`);
    }

    return result.modifiedCount;
  }

  /**
   * Get monitor statistics
   */
  getStats() {
    return {
      isRunning: this.isRunning,
      chainId: this.chainId,
      pendingCount: this.pendingCount,
      dedupCacheSize: this.processedHashes.size,
      ...this.stats,
    };
  }

  /**
   * Stop mempool monitoring
   */
  async stop() {
    if (!this.isRunning) return;

    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    if (this.wsProvider) {
      this.wsProvider.removeAllListeners('pending');
      await this.wsProvider.destroy();
    }

    this.isRunning = false;
    logger.info('🛑 Mempool monitor stopped');
  }
}

module.exports = new MempoolMonitor();
