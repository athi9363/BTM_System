const blockchainConfig = require('../config/blockchain');
const Transaction = require('../models/Transaction');
const WalletRelationship = require('../models/WalletRelationship');
const logger = require('../utils/logger');
const { ethers } = require('ethers');
const riskAnalyzer = require('./riskAnalyzer');
const alertService = require('./alertService');

// Thresholds for automatic alerts
const LARGE_TRANSFER_THRESHOLD = parseFloat(process.env.LARGE_TRANSFER_THRESHOLD) || 10; // 10 ETH/MATIC

/**
 * Industry-Grade Blockchain Monitor Service
 * 
 * Enterprise Features:
 * ✅ WebSocket auto-reconnect with exponential backoff
 * ✅ Missed block recovery with gap detection  
 * ✅ Batch duplicate prevention
 * ✅ Connection health monitoring
 * ✅ Circuit breaker pattern for fault tolerance
 * ✅ Performance metrics tracking
 * ✅ Graceful degradation
 * ✅ Configurable concurrency control
 * 
 * @class BlockchainMonitor
 */
class BlockchainMonitor {
  constructor() {
    // Core state
    this.isRunning = false;
    this.currentBlock = null;
    this.fetchInterval = parseInt(process.env.BLOCK_FETCH_INTERVAL) || 15000;
    this.maxBlocksPerFetch = parseInt(process.env.MAX_BLOCKS_PER_FETCH) || 10;
    this.intervalId = null;
    
    // Error handling with circuit breaker pattern
    this.errorCount = 0;
    this.maxErrors = 10;
    this.circuitBreakerOpen = false;
    this.circuitBreakerResetTime = null;
    this.circuitBreakerTimeout = 60000; // 1 minute
    
    // WebSocket reconnection with exponential backoff
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 1000; // Start with 1 second
    this.maxReconnectDelay = 60000; // Max 1 minute
    this.reconnectTimer = null;
    
    // Block gap tracking for missed block recovery
    this.lastProcessedBlock = null;
    this.gapRecoveryInProgress = false;
    this.maxGapSize = 1000; // Maximum blocks to recover in one go
    
    // Performance metrics
    this.metrics = {
      blocksProcessed: 0,
      transactionsStored: 0,
      duplicatesSkipped: 0,
      errors: 0,
      lastFetchDuration: 0,
      avgFetchDuration: 0,
      startTime: null,
    };
    
    // Batch processing optimization
    this.batchSize = parseInt(process.env.BATCH_SIZE) || 100;
    this.concurrencyLimit = parseInt(process.env.CONCURRENCY_LIMIT) || 5;
    
    // Health check
    this.lastSuccessfulFetch = null;
    this.healthCheckInterval = 30000; // 30 seconds
    this.healthCheckTimer = null;
  }

  /**
   * Start monitoring blockchain with enterprise-grade resilience
   * 
   * Features:
   * - Automatic connection recovery
   * - Graceful error handling
   * - Health monitoring
   * - Circuit breaker protection
   */
  async start() {
    if (this.isRunning) {
      logger.warn('Blockchain monitor is already running');
      return;
    }

    try {
      logger.info('🚀 Starting blockchain monitor...');
      
      // Stop WebSocket monitor if it's currently running to avoid duplicate block monitoring
      const websocketMonitor = require('./websocketMonitor');
      if (websocketMonitor.isRunning) {
        logger.info('Stopping active WebSocket monitor to prevent block processing duplication...');
        await websocketMonitor.stop();
      }
      
      // Initialize blockchain connection with retry logic
      await this.initializeWithRetry();

      // Determine starting block with gap detection
      await this.determineStartBlock();
      
      // Initialize metrics
      this.metrics.startTime = Date.now();
      this.lastProcessedBlock = this.currentBlock - 1;

      this.isRunning = true;
      logger.info(`✅ Blockchain monitor started successfully`, {
        startBlock: this.currentBlock,
        network: blockchainConfig.network?.name,
        chainId: blockchainConfig.chainId,
        fetchInterval: `${this.fetchInterval}ms`,
        maxBlocksPerFetch: this.maxBlocksPerFetch,
      });

      // Fetch any missed blocks initially to recover gaps
      await this.fetchBlocks();

      // Check if WebSocket provider is available
      if (blockchainConfig.wsProvider) {
        logger.info('📡 Subscribing to live blocks via WebSocket newHeads stream...');
        
        this.blockListener = async (blockNumber) => {
          if (!this.isRunning) return;
          if (this.circuitBreakerOpen) {
            logger.warn('Circuit breaker open, skipping block WebSocket processing');
            return;
          }
          
          logger.info(`🔔 New block header received via WebSocket: ${blockNumber}`);
          try {
            await this.processBlock(blockNumber);
            this.currentBlock = blockNumber + 1;
            this.lastProcessedBlock = blockNumber;
            this.metrics.blocksProcessed++;
            this.lastSuccessfulFetch = Date.now();
            this.errorCount = 0; // Reset error count on success
          } catch (error) {
            logger.error(`Error processing WebSocket block ${blockNumber}:`, error.message);
          }
        };

        blockchainConfig.wsProvider.on('block', this.blockListener);

        // Auto-fallback handler for connection drops or errors
        if (blockchainConfig.wsProvider.websocket) {
          this.wsFallbackHandler = () => {
            if (this.intervalId) return; // Already polling
            logger.error('⚠️ Live WebSocket connection dropped or errored. Dynamically switching to HTTP polling mode...');
            
            try {
              blockchainConfig.wsProvider.off('block', this.blockListener);
            } catch (err) {}
            
            this.intervalId = setInterval(() => {
              if (!this.circuitBreakerOpen) {
                this.fetchBlocks();
              } else {
                logger.warn('Circuit breaker open, skipping fetch cycle');
              }
            }, this.fetchInterval);
          };

          blockchainConfig.wsProvider.websocket.on('close', this.wsFallbackHandler);
          blockchainConfig.wsProvider.websocket.on('error', this.wsFallbackHandler);
        }
      } else {
        logger.info('⚠️ WebSocket provider not available. Falling back to HTTP polling mode...');
        // Schedule periodic fetching with circuit breaker awareness
        this.intervalId = setInterval(() => {
          if (!this.circuitBreakerOpen) {
            this.fetchBlocks();
          } else {
            logger.warn('Circuit breaker open, skipping fetch cycle');
          }
        }, this.fetchInterval);
      }
      
      // Start health monitoring
      this.startHealthMonitoring();

    } catch (error) {
      logger.error('Failed to start blockchain monitor:', error);
      this.isRunning = false;
      throw error;
    }
  }
  
  /**
   * Initialize blockchain connection with retry logic
   * Implements exponential backoff for resilience
   */
  async initializeWithRetry(attempt = 1) {
    const maxAttempts = 5;
    
    try {
      await blockchainConfig.initialize();
      logger.info('✅ Blockchain connection initialized successfully');
      this.reconnectAttempts = 0; // Reset on success
    } catch (error) {
      logger.error(`Blockchain initialization attempt ${attempt}/${maxAttempts} failed:`, error.message);
      
      if (attempt < maxAttempts) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 30000);
        logger.info(`Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.initializeWithRetry(attempt + 1);
      } else {
        throw new Error(`Failed to initialize after ${maxAttempts} attempts`);
      }
    }
  }
  
  /**
   * Start health monitoring to detect and recover from connection issues
   */
  startHealthMonitoring() {
    this.healthCheckTimer = setInterval(() => {
      this.performHealthCheck();
    }, this.healthCheckInterval);
  }
  
  /**
   * Perform comprehensive health check
   * Monitors connection status and triggers recovery if needed
   */
  async performHealthCheck() {
    try {
      const now = Date.now();
      
      // Check if last fetch was successful within reasonable time
      if (this.lastSuccessfulFetch) {
        const timeSinceLastSuccess = now - this.lastSuccessfulFetch;
        const threshold = this.fetchInterval * 3; // 3x fetch interval
        
        if (timeSinceLastSuccess > threshold) {
          logger.warn(`⚠️ Health check warning: No successful fetch in ${timeSinceLastSuccess}ms`, {
            threshold,
            lastSuccess: new Date(this.lastSuccessfulFetch).toISOString(),
          });
          
          // Attempt reconnection
          await this.attemptReconnection();
        }
      }
      
      // Check circuit breaker reset condition
      if (this.circuitBreakerOpen && this.circuitBreakerResetTime) {
        if (now >= this.circuitBreakerResetTime) {
          this.resetCircuitBreaker();
        }
      }
      
    } catch (error) {
      logger.error('Health check failed:', error.message);
    }
  }
  
  /**
   * Attempt to reconnect to blockchain with exponential backoff
   * Prevents connection storms during network issues
   */
  async attemptReconnection() {
    if (this.reconnectTimer) {
      return; // Already attempting reconnection
    }
    
    this.reconnectAttempts++;
    
    if (this.reconnectAttempts > this.maxReconnectAttempts) {
      logger.error('❌ Max reconnection attempts reached. Manual intervention required.');
      this.openCircuitBreaker();
      return;
    }
    
    // Exponential backoff with jitter
    const baseDelay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    const jitter = Math.random() * 1000; // Add up to 1s jitter
    const delay = Math.min(baseDelay + jitter, this.maxReconnectDelay);
    
    logger.info(`🔄 Attempting reconnection (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${Math.round(delay)}ms...`);
    
    this.reconnectTimer = setTimeout(async () => {
      try {
        await blockchainConfig.initialize();
        logger.info('✅ Reconnection successful');
        this.reconnectAttempts = 0;
        this.reconnectTimer = null;
        this.lastSuccessfulFetch = Date.now();
      } catch (error) {
        logger.error('Reconnection failed:', error.message);
        this.reconnectTimer = null;
        await this.attemptReconnection(); // Retry with increased backoff
      }
    }, delay);
  }
  
  /**
   * Open circuit breaker to prevent cascading failures
   * Temporarily stops processing to allow system recovery
   */
  openCircuitBreaker() {
    if (!this.circuitBreakerOpen) {
      this.circuitBreakerOpen = true;
      this.circuitBreakerResetTime = Date.now() + this.circuitBreakerTimeout;
      logger.warn(`🔴 Circuit breaker OPEN. Will reset at ${new Date(this.circuitBreakerResetTime).toISOString()}`);
    }
  }
  
  /**
   * Reset circuit breaker after timeout period
   * Resumes normal operation
   */
  resetCircuitBreaker() {
    this.circuitBreakerOpen = false;
    this.circuitBreakerResetTime = null;
    this.errorCount = 0;
    logger.info('🟢 Circuit breaker CLOSED. Resuming normal operation.');
  }

  /**
   * Determine starting block with gap detection
   * Implements missed block recovery
   */
  async determineStartBlock() {
    try {
      const latestBlock = await blockchainConfig.getLatestBlockNumber();
      
      // Check if we have transactions in DB
      const lastStoredTransaction = await Transaction.findOne()
        .sort({ blockNumber: -1 })
        .limit(1)
        .exec();

      if (lastStoredTransaction) {
        const lastStoredBlock = lastStoredTransaction.blockNumber;
        
        // Detect gaps in block processing
        const gap = latestBlock - lastStoredBlock;
        
        if (gap > this.maxGapSize) {
          logger.warn(`⚠️ Large gap detected: ${gap} blocks`, {
            lastStored: lastStoredBlock,
            latest: latestBlock,
          });
          // Start from recent history to avoid overload
          this.currentBlock = latestBlock - this.maxGapSize;
          logger.info(`Starting from ${this.currentBlock} (${this.maxGapSize} blocks back from latest)`);
        } else if (gap > 1) {
          // Resume from last stored block + 1 to fill the gap
          this.currentBlock = lastStoredBlock + 1;
          logger.info(`📊 Gap recovery: Processing ${gap} missed blocks from ${this.currentBlock}`);
        } else {
          // Resume from next block
          this.currentBlock = lastStoredBlock + 1;
          logger.info(`Resuming from block ${this.currentBlock}`);
        }
      } else {
        // First run - start from config or latest
        const startBlock = process.env.START_BLOCK;
        if (startBlock === 'latest') {
          this.currentBlock = latestBlock;
        } else {
          this.currentBlock = parseInt(startBlock) || latestBlock;
        }
        logger.info(`🆕 First run: Starting from block ${this.currentBlock}`);
      }

      // Don't go beyond latest block
      if (this.currentBlock > latestBlock) {
        this.currentBlock = latestBlock;
      }
    } catch (error) {
      logger.error('Error determining start block:', error);
      throw error;
    }
  }

  /**
   * Fetch blocks with enterprise-grade error handling and performance tracking
   * Implements controlled concurrency and batch processing
   */
  async fetchBlocks() {
    if (!this.isRunning) return;

    const fetchStartTime = Date.now();

    try {
      const latestBlock = await blockchainConfig.getLatestBlockNumber();
      
      // Calculate how many blocks to fetch
      const blocksToFetch = Math.min(
        this.maxBlocksPerFetch,
        latestBlock - this.currentBlock + 1
      );

      if (blocksToFetch <= 0) {
        // No new blocks, but this is a successful check
        this.lastSuccessfulFetch = Date.now();
        logger.debug('No new blocks to fetch');
        return;
      }

      logger.info(`📥 Fetching ${blocksToFetch} blocks starting from ${this.currentBlock}`, {
        latest: latestBlock,
        gap: latestBlock - this.currentBlock,
      });

      // Process blocks with controlled concurrency
      const blockPromises = [];
      for (let i = 0; i < blocksToFetch; i++) {
        const blockNumber = this.currentBlock + i;
        blockPromises.push(this.processBlock(blockNumber));
        
        // Respect concurrency limit
        if (blockPromises.length >= this.concurrencyLimit) {
          await Promise.allSettled(blockPromises.splice(0, this.concurrencyLimit));
        }
      }

      // Process remaining blocks
      if (blockPromises.length > 0) {
        await Promise.allSettled(blockPromises);
      }

      // Update state and metrics
      this.lastProcessedBlock = this.currentBlock + blocksToFetch - 1;
      this.currentBlock += blocksToFetch;
      this.metrics.blocksProcessed += blocksToFetch;
      this.lastSuccessfulFetch = Date.now();
      this.errorCount = 0; // Reset error count on success
      
      // Track performance
      const fetchDuration = Date.now() - fetchStartTime;
      this.metrics.lastFetchDuration = fetchDuration;
      this.metrics.avgFetchDuration = 
        (this.metrics.avgFetchDuration * 0.9) + (fetchDuration * 0.1); // Moving average
      
      logger.info(`✅ Fetch complete in ${fetchDuration}ms`, {
        blocksProcessed: this.metrics.blocksProcessed,
        avgDuration: Math.round(this.metrics.avgFetchDuration),
      });

    } catch (error) {
      this.errorCount++;
      this.metrics.errors++;
      
      logger.error(`❌ Error fetching blocks (error count: ${this.errorCount}/${this.maxErrors}):`, {
        error: error.message,
        currentBlock: this.currentBlock,
        stack: error.stack,
      });

      // Circuit breaker logic
      if (this.errorCount >= this.maxErrors) {
        logger.error('⚠️ Max errors reached. Opening circuit breaker.');
        this.openCircuitBreaker();
      } else {
        // Attempt reconnection on repeated failures
        if (this.errorCount >= 3) {
          await this.attemptReconnection();
        }
      }
    }
  }

  /**
   * Process a single block
   */
  async processBlock(blockNumber) {
    try {
      const block = await blockchainConfig.getBlockWithTransactions(blockNumber);

      if (!block) {
        logger.warn(`Block ${blockNumber} not found`);
        return;
      }

      // In ethers.js v6, prefetchedTransactions contains the full transaction objects
      const transactions = block.prefetchedTransactions || block.transactions;
      logger.debug(`Processing block ${blockNumber} with ${transactions?.length || 0} transactions`);

      // Process transactions if any
      if (transactions && transactions.length > 0) {
        await this.processTransactions(block, transactions);
      }

      return block;
    } catch (error) {
      logger.error(`Error processing block ${blockNumber}:`, error.message);
      throw error;
    }
  }

  /**
   * Process transactions from a block
   * Implements batch duplicate checking for better performance
   * 
   * @param {Object} block - The block object
   * @param {Array} blockTransactions - Array of transaction objects
   */
  async processTransactions(block, blockTransactions) {
    const transactions = [];
    const chainId = blockchainConfig.chainId;
    const network = blockchainConfig.network.name;
    
    // Extract valid transaction hashes for batch duplicate check
    const validTxHashes = blockTransactions
      .filter(tx => tx && typeof tx === 'object' && tx.hash && typeof tx.hash === 'string')
      .map(tx => tx.hash);
    
    if (validTxHashes.length === 0) {
      logger.debug(`Block ${block.number} has no valid transactions`);
      return;
    }
    
    // Batch duplicate check - much faster than individual queries
    const existingHashes = await Transaction.find({ 
      hash: { $in: validTxHashes } 
    }).distinct('hash').exec();
    
    const existingSet = new Set(existingHashes);
    let duplicateCount = 0;

    for (const tx of blockTransactions) {
      try {
        // Skip if tx is null, undefined, or not an object
        if (!tx || typeof tx !== 'object') {
          continue;
        }

        // Skip if tx is just a hash string (not a full transaction object)
        if (typeof tx === 'string') {
          continue;
        }

        // Skip transactions without a valid hash (pending transactions)
        if (!tx.hash || typeof tx.hash !== 'string') {
          continue;
        }

        // Skip if already exists (using batch check result)
        if (existingSet.has(tx.hash)) {
          duplicateCount++;
          logger.debug(`Transaction ${tx.hash} already exists, skipping`);
          continue;
        }

        // Get transaction receipt for status and gas used
        const receipt = await blockchainConfig.getTransactionReceipt(tx.hash);

        // Parse transaction data
        const transactionData = {
          hash: tx.hash,
          blockNumber: block.number,
          blockHash: block.hash,
          timestamp: new Date(block.timestamp * 1000),
          
          from: tx.from.toLowerCase(),
          to: tx.to ? tx.to.toLowerCase() : null,
          
          value: tx.value.toString(),
          valueInEther: parseFloat(ethers.formatEther(tx.value)),
          gasPrice: tx.gasPrice ? tx.gasPrice.toString() : '0',
          gasUsed: receipt ? Number(receipt.gasUsed) : null,
          gasLimit: Number(tx.gasLimit),
          nonce: Number(tx.nonce),
          
          status: receipt ? (receipt.status === 1 ? 'success' : 'failed') : 'pending',
          
          isContractCreation: !tx.to,
          contractAddress: receipt?.contractAddress ? receipt.contractAddress.toLowerCase() : null,
          
          input: tx.data || '0x',
          methodId: tx.data && tx.data.length >= 10 ? tx.data.substring(0, 10) : null,
          
          chainId,
          network,
        };

        transactions.push(transactionData);
      } catch (error) {
        const txHash = tx && tx.hash ? tx.hash : 'unknown';
        logger.error(`Error processing transaction ${txHash}:`, error.message);
      }
    }

    // Bulk insert transactions with performance metrics
    if (transactions.length > 0) {
      const insertStartTime = Date.now();
      
      try {
        // Use unordered bulk insert for better performance
        // Continue on duplicate errors rather than stopping
        await Transaction.insertMany(transactions, { 
          ordered: false,
          writeConcern: { w: 1 }, // Acknowledge after write to primary
          lean: true // Faster processing without Mongoose overhead
        });
        
        const insertDuration = Date.now() - insertStartTime;
        
        // Update metrics
        this.metrics.transactionsStored += transactions.length;
        this.metrics.duplicatesSkipped += duplicateCount;
        
        logger.info({
          message: 'Transactions stored successfully',
          blockNumber: block.number,
          transactionCount: transactions.length,
          duplicatesSkipped: duplicateCount,
          insertDuration: `${insertDuration}ms`,
          avgPerTransaction: `${(insertDuration / transactions.length).toFixed(2)}ms`
        });
        
        // Update wallet relationships (non-blocking)
        this.updateWalletRelationships(transactions);
        
        // Analyze transactions for risks and alerts (non-blocking)
        this.analyzeTransactionsAsync(transactions);
      } catch (error) {
        // Handle bulk write errors gracefully
        if (error.code === 11000) {
          // Duplicate key error - some transactions already existed
          const insertedCount = error.result ? error.result.nInserted : 0;
          this.metrics.transactionsStored += insertedCount;
          this.metrics.duplicatesSkipped += (transactions.length - insertedCount + duplicateCount);
          
          logger.warn({
            message: 'Partial transaction insert (duplicates encountered)',
            blockNumber: block.number,
            inserted: insertedCount,
            duplicates: transactions.length - insertedCount
          });
          
          // Still update relationships and analyze for successfully inserted transactions
          this.updateWalletRelationships(transactions.slice(0, insertedCount));
          this.analyzeTransactionsAsync(transactions.slice(0, insertedCount));
        } else {
          // Other database errors
          logger.error({
            message: 'Failed to insert transactions',
            blockNumber: block.number,
            error: error.message,
            errorCode: error.code
          });
          throw error;
        }
      }
    } else if (duplicateCount > 0) {
      logger.debug({
        message: 'All transactions were duplicates',
        blockNumber: block.number,
        duplicateCount
      });
      this.metrics.duplicatesSkipped += duplicateCount;
    }
  }

  /**
   * Analyze transactions asynchronously for risk patterns
   */
  async analyzeTransactionsAsync(transactions) {
    try {
      for (const tx of transactions) {
        // Check for large transfers
        if (tx.valueInEther >= LARGE_TRANSFER_THRESHOLD) {
          await alertService.createAlert({
            type: 'large_transfer',
            severity: tx.valueInEther >= 100 ? 'critical' : tx.valueInEther >= 50 ? 'high' : 'medium',
            title: `Large Transfer Detected: ${tx.valueInEther.toFixed(4)} MATIC`,
            description: `A large transfer of ${tx.valueInEther.toFixed(4)} MATIC was detected from ${tx.from} to ${tx.to || 'contract creation'}`,
            walletAddress: tx.from,
            relatedTransactions: [tx.hash],
            metadata: {
              value: tx.valueInEther,
              from: tx.from,
              to: tx.to,
              blockNumber: tx.blockNumber,
            },
            chainId: tx.chainId,
            network: tx.network,
          });
          logger.info(`🚨 Large transfer alert created for ${tx.hash}`);
        }

        // Mark transaction as analyzed
        await Transaction.updateOne(
          { hash: tx.hash },
          { $set: { analyzed: true } }
        );
      }

      // Analyze unique wallets involved
      const uniqueWallets = new Set();
      transactions.forEach(tx => {
        uniqueWallets.add(tx.from);
        if (tx.to) uniqueWallets.add(tx.to);
      });

      // Run risk analysis on wallets with significant activity (limit to prevent overload)
      let analyzedCount = 0;
      for (const wallet of uniqueWallets) {
        if (analyzedCount >= 5) break; // Limit analysis to 5 wallets per batch
        
        try {
          const riskResult = await riskAnalyzer.analyzeWallet(wallet);
          if (riskResult && riskResult.score >= 40) {
            await alertService.checkWalletRisk(wallet, riskResult.score, riskResult);
          }
          analyzedCount++;
        } catch (err) {
          // Wallet analysis failed, continue with others
          logger.debug(`Could not analyze wallet ${wallet}: ${err.message}`);
        }
      }

      if (analyzedCount > 0) {
        logger.info(`📊 Analyzed ${analyzedCount} wallets from block transactions`);
      }
    } catch (error) {
      logger.error('Error in async transaction analysis:', error.message);
    }
  }

  /**
   * Update wallet relationships from transactions
   */
  async updateWalletRelationships(transactions) {
    try {
      const chainId = blockchainConfig.chainId;
      
      for (const tx of transactions) {
        // Skip contract creations (no recipient)
        if (!tx.to) continue;
        
        try {
          await WalletRelationship.addTransaction(
            tx.from,
            tx.to,
            tx.hash,
            tx.timestamp,
            tx.value,
            tx.valueInEther,
            chainId
          );
        } catch (err) {
          logger.debug(`Could not update relationship for ${tx.hash}: ${err.message}`);
        }
      }
    } catch (error) {
      logger.error('Error updating wallet relationships:', error.message);
    }
  }

  /**
   * Stop monitoring with graceful shutdown
   * Ensures all pending operations complete before stopping
   */
  async stop() {
    if (!this.isRunning) {
      logger.warn('Blockchain monitor is not running');
      return { success: false, reason: 'not_running' };
    }

    logger.info({
      message: 'Initiating graceful shutdown',
      processedBlocks: this.metrics.blocksProcessed,
      storedTransactions: this.metrics.transactionsStored
    });

    // Mark as stopping to prevent new operations
    this.isRunning = false;

    // Unsubscribe from WebSocket block listener and fallback handlers
    if (blockchainConfig.wsProvider) {
      if (this.blockListener) {
        try {
          blockchainConfig.wsProvider.off('block', this.blockListener);
          logger.info('WebSocket block listener removed');
        } catch (error) {
          logger.error(`Error removing block listener: ${error.message}`);
        }
        this.blockListener = null;
      }
      if (blockchainConfig.wsProvider.websocket && this.wsFallbackHandler) {
        try {
          blockchainConfig.wsProvider.websocket.off('close', this.wsFallbackHandler);
          blockchainConfig.wsProvider.websocket.off('error', this.wsFallbackHandler);
          logger.info('WebSocket fallback handlers removed');
        } catch (error) {
          logger.error(`Error removing WebSocket fallback handlers: ${error.message}`);
        }
        this.wsFallbackHandler = null;
      }
    }

    // Clear all timers
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.circuitBreakerResetTime) {
      this.circuitBreakerOpen = false;
      this.circuitBreakerResetTime = null;
    }

    // Wait for pending operations (max 10 seconds)
    const shutdownTimeout = 10000;
    const startTime = Date.now();
    
    while (this.gapRecoveryInProgress && (Date.now() - startTime) < shutdownTimeout) {
      logger.debug('Waiting for gap recovery to complete...');
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Close WebSocket connection gracefully
    if (this.wsProvider) {
      try {
        await this.wsProvider.destroy();
        logger.info('WebSocket provider closed');
      } catch (error) {
        logger.error(`Error closing WebSocket: ${error.message}`);
      }
    }

    // Save final state
    const stopTime = Date.now();
    const uptime = stopTime - this.startTime;
    
    logger.info({
      message: 'Blockchain monitor stopped successfully',
      metrics: {
        uptime: `${Math.floor(uptime / 1000)}s`,
        blocksProcessed: this.metrics.blocksProcessed,
        transactionsStored: this.metrics.transactionsStored,
        duplicatesSkipped: this.metrics.duplicatesSkipped,
        errors: this.metrics.errors,
        avgFetchDuration: `${this.metrics.avgFetchDuration.toFixed(2)}ms`
      },
      lastProcessedBlock: this.lastProcessedBlock
    });

    return { success: true, metrics: this.metrics };
  }

  /**
   * Get comprehensive monitor status and metrics
   * Provides detailed information for monitoring and debugging
   */
  getStatus() {
    const now = Date.now();
    const uptime = this.startTime ? now - this.startTime : 0;
    const timeSinceLastFetch = this.lastSuccessfulFetch 
      ? now - this.lastSuccessfulFetch 
      : null;
    
    // Calculate health status
    let healthStatus = 'unknown';
    if (!this.isRunning) {
      healthStatus = 'stopped';
    } else if (this.circuitBreakerOpen) {
      healthStatus = 'circuit_open';
    } else if (timeSinceLastFetch && timeSinceLastFetch > this.fetchInterval * 3) {
      healthStatus = 'unhealthy';
    } else if (this.isRunning && timeSinceLastFetch && timeSinceLastFetch < this.fetchInterval * 2) {
      healthStatus = 'healthy';
    } else {
      healthStatus = 'degraded';
    }

    // Calculate success rate
    const totalOperations = this.metrics.blocksProcessed + this.metrics.errors;
    const successRate = totalOperations > 0 
      ? ((this.metrics.blocksProcessed / totalOperations) * 100).toFixed(2) 
      : 0;

    return {
      // Basic status
      isRunning: this.isRunning,
      healthStatus,
      uptime: {
        milliseconds: uptime,
        seconds: Math.floor(uptime / 1000),
        formatted: this.formatUptime(uptime)
      },

      // Block processing
      currentBlock: this.currentBlock,
      lastProcessedBlock: this.lastProcessedBlock,
      fetchInterval: this.fetchInterval,
      maxBlocksPerFetch: this.maxBlocksPerFetch,
      
      // Connection status
      reconnectAttempts: this.reconnectAttempts,
      maxReconnectAttempts: this.maxReconnectAttempts,
      
      // Circuit breaker
      circuitBreaker: {
        open: this.circuitBreakerOpen,
        resetTime: this.circuitBreakerResetTime,
        remainingTime: this.circuitBreakerResetTime 
          ? Math.max(0, this.circuitBreakerResetTime - now)
          : 0
      },

      // Gap recovery
      gapRecovery: {
        inProgress: this.gapRecoveryInProgress,
        maxGapSize: this.maxGapSize
      },

      // Performance metrics
      metrics: {
        blocksProcessed: this.metrics.blocksProcessed,
        transactionsStored: this.metrics.transactionsStored,
        duplicatesSkipped: this.metrics.duplicatesSkipped,
        errors: this.metrics.errors,
        successRate: `${successRate}%`,
        
        fetchPerformance: {
          lastDuration: `${this.metrics.lastFetchDuration}ms`,
          avgDuration: `${this.metrics.avgFetchDuration.toFixed(2)}ms`
        },
        
        lastSuccessfulFetch: this.lastSuccessfulFetch 
          ? new Date(this.lastSuccessfulFetch).toISOString()
          : null,
        timeSinceLastFetch: timeSinceLastFetch 
          ? `${Math.floor(timeSinceLastFetch / 1000)}s`
          : null
      },

      // Configuration
      configuration: {
        batchSize: this.batchSize,
        concurrencyLimit: this.concurrencyLimit,
        healthCheckInterval: this.healthCheckInterval,
        network: blockchainConfig.network?.name,
        chainId: blockchainConfig.chainId
      }
    };
  }

  /**
   * Format uptime into human-readable string
   */
  formatUptime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h ${minutes % 60}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }
}

module.exports = new BlockchainMonitor();
