/**
 * WebSocket Blockchain Monitor Service
 * 
 * Real-time blockchain monitoring using WebSocket connection to Polygon RPC
 * Features:
 * - Subscribes to new blocks in real-time
 * - Automatic reconnection with exponential backoff
 * - Missed block detection and recovery
 * - Watchlist filtering (high-priority wallets)
 * - Threshold-based transaction filtering
 * - Rate limiting protection
 */

const { WebSocketProvider } = require('ethers');
const Transaction = require('../models/Transaction');
const WalletProfile = require('../models/WalletProfile');
const logger = require('../utils/logger');
const riskAnalyzer = require('./riskAnalyzer');
const alertService = require('./alertService');

class WebSocketMonitor {
  constructor() {
    this.provider = null;
    this.isRunning = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 1000; // Start with 1 second
    this.maxReconnectDelay = 60000; // Max 1 minute
    this.lastProcessedBlock = null;
    this.missedBlockQueue = [];
    this.rateLimitDelay = 100; // ms between requests
    this.lastRequestTime = 0;
    
    // Watchlist: High-priority wallet addresses to monitor
    this.watchlist = new Set(
      (process.env.WATCHLIST_ADDRESSES || '').split(',').filter(addr => addr.trim())
    );
    
    // Thresholds for filtering
    this.thresholds = {
      minValueEther: parseFloat(process.env.MIN_TX_VALUE_ETHER || '0.1'),
      highValueEther: parseFloat(process.env.HIGH_TX_VALUE_ETHER || '10'),
      maxGasPrice: parseFloat(process.env.MAX_GAS_PRICE_GWEI || '500')
    };

    // Statistics
    this.stats = {
      blocksProcessed: 0,
      transactionsStored: 0,
      reconnections: 0,
      missedBlocksRecovered: 0,
      watchlistHits: 0,
      startTime: null
    };
  }

  /**
   * Initialize WebSocket provider and start monitoring
   */
  async start() {
    if (this.isRunning) {
      logger.warn('WebSocket monitor is already running');
      return;
    }

    // Stop polling blockchain monitor if it's currently running to avoid duplicate block monitoring
    const blockchainMonitor = require('./blockchainMonitor');
    if (blockchainMonitor.isRunning) {
      logger.info('Stopping polling blockchain monitor to prevent block processing duplication...');
      await blockchainMonitor.stop();
    }

    const wsUrl = process.env.POLYGON_WS_RPC_URL;
    if (!wsUrl) {
      throw new Error('POLYGON_WS_RPC_URL not configured in environment');
    }

    logger.info(`Starting WebSocket monitor with URL: ${wsUrl.substring(0, 30)}...`);
    this.stats.startTime = new Date();
    
    await this.connect();
  }

  /**
   * Connect to WebSocket provider
   */
  async connect() {
    try {
      // Create WebSocket provider
      this.provider = new WebSocketProvider(process.env.POLYGON_WS_RPC_URL);
      
      // Set up event listeners
      this.setupEventListeners();
      
      // Wait for connection to be ready
      await this.provider._waitUntilReady();
      
      logger.info('WebSocket connection established successfully');
      this.isRunning = true;
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000;

      // Get the latest block to set baseline
      const latestBlock = await this.provider.getBlockNumber();
      this.lastProcessedBlock = latestBlock;
      logger.info(`Starting from block ${latestBlock}`);

      // Subscribe to new blocks
      this.subscribeToBlocks();

    } catch (error) {
      logger.error('Failed to connect to WebSocket:', error);
      await this.handleReconnection();
    }
  }

  /**
   * Set up WebSocket event listeners
   */
  setupEventListeners() {
    // Connection opened
    this.provider.websocket.on('open', () => {
      logger.info('WebSocket connection opened');
    });

    // Connection closed
    this.provider.websocket.on('close', (code, reason) => {
      logger.warn(`WebSocket connection closed. Code: ${code}, Reason: ${reason}`);
      this.isRunning = false;
      this.handleReconnection();
    });

    // Connection error
    this.provider.websocket.on('error', (error) => {
      logger.error('WebSocket error:', error);
    });

    // Provider errors
    this.provider.on('error', (error) => {
      logger.error('Provider error:', error);
    });
  }

  /**
   * Subscribe to new blocks and process them
   */
  subscribeToBlocks() {
    logger.info('Subscribing to new blocks...');

    // Listen for new blocks
    this.provider.on('block', async (blockNumber) => {
      try {
        await this.processBlock(blockNumber);
      } catch (error) {
        logger.error(`Error processing block ${blockNumber}:`, error);
      }
    });

    logger.info('Successfully subscribed to block events');
  }

  /**
   * Process a new block
   */
  async processBlock(blockNumber) {
    // Rate limiting
    await this.enforceRateLimit();

    logger.info(`Processing block ${blockNumber}...`);

    try {
      // Check for missed blocks
      if (this.lastProcessedBlock && blockNumber > this.lastProcessedBlock + 1) {
        const missedCount = blockNumber - this.lastProcessedBlock - 1;
        logger.warn(`Detected ${missedCount} missed blocks between ${this.lastProcessedBlock} and ${blockNumber}`);
        
        // Queue missed blocks for recovery
        for (let i = this.lastProcessedBlock + 1; i < blockNumber; i++) {
          this.missedBlockQueue.push(i);
        }
        
        // Process missed blocks in background
        this.processMissedBlocks();
      }

      // Fetch block with transactions
      const block = await this.provider.getBlock(blockNumber, true);
      
      if (!block) {
        logger.warn(`Block ${blockNumber} not found`);
        return;
      }

      // Filter and process transactions
      const filteredTransactions = this.filterTransactions(block.transactions);
      
      if (filteredTransactions.length > 0) {
        await this.storeTransactions(filteredTransactions, block);
        logger.info(`Stored ${filteredTransactions.length} filtered transactions from block ${blockNumber}`);
      }

      this.lastProcessedBlock = blockNumber;
      this.stats.blocksProcessed++;

      // Log progress every 10 blocks
      if (blockNumber % 10 === 0) {
        this.logStats();
      }

    } catch (error) {
      logger.error(`Error processing block ${blockNumber}:`, error);
      throw error;
    }
  }

  /**
   * Filter transactions based on watchlist and thresholds
   */
  filterTransactions(transactions) {
    if (!transactions || transactions.length === 0) return [];

    const filtered = [];

    for (const tx of transactions) {
      const valueInEther = parseFloat(tx.value) / 1e18;
      const gasPriceGwei = parseFloat(tx.gasPrice || 0) / 1e9;

      // Check if transaction meets any filtering criteria
      const isWatchlisted = this.isWatchlisted(tx.from) || this.isWatchlisted(tx.to);
      const meetsValueThreshold = valueInEther >= this.thresholds.minValueEther;
      const isHighValue = valueInEther >= this.thresholds.highValueEther;
      const withinGasLimit = gasPriceGwei <= this.thresholds.maxGasPrice;

      if ((isWatchlisted || meetsValueThreshold || isHighValue) && withinGasLimit) {
        filtered.push(tx);
        
        if (isWatchlisted) {
          this.stats.watchlistHits++;
          logger.info(`Watchlist hit: ${tx.hash} (${tx.from} → ${tx.to}, ${valueInEther.toFixed(4)} MATIC)`);
        }
        
        if (isHighValue) {
          logger.warn(`High-value transaction: ${tx.hash} (${valueInEther.toFixed(4)} MATIC)`);
        }
      }
    }

    return filtered;
  }

  /**
   * Check if address is in watchlist
   */
  isWatchlisted(address) {
    if (!address) return false;
    return this.watchlist.has(address.toLowerCase());
  }

  /**
   * Store filtered transactions in MongoDB
   */
  async storeTransactions(transactions, block) {
    const txDocs = transactions.map(tx => {
      const valueInEther = parseFloat(tx.value) / 1e18;
      
      return {
        hash: tx.hash,
        blockNumber: block.number,
        blockHash: block.hash || '',
        timestamp: new Date(block.timestamp * 1000),
        from: tx.from.toLowerCase(),
        to: tx.to ? tx.to.toLowerCase() : null,
        value: tx.value.toString(),
        valueInEther: valueInEther,
        gasPrice: tx.gasPrice ? tx.gasPrice.toString() : '0',
        gasLimit: tx.gasLimit ? Number(tx.gasLimit) : 21000,
        gasUsed: null, // Will be updated when receipt is available
        nonce: Number(tx.nonce) || 0,
        input: tx.data || '0x',
        status: 'pending',
        isContractCreation: !tx.to,
        methodId: tx.data && tx.data.length >= 10 ? tx.data.substring(0, 10) : null,
        chain: 'polygon',
        chainId: 137, // Polygon mainnet chain ID
        network: 'polygon',
        isWatchlisted: this.isWatchlisted(tx.from) || this.isWatchlisted(tx.to)
      };
    });

    try {
      // Insert transactions (ignore duplicates)
      const result = await Transaction.insertMany(txDocs, { 
        ordered: false,
        lean: true 
      });
      
      this.stats.transactionsStored += result.length;

      // Analyze wallet profiles for watchlisted transactions
      await this.analyzeWatchlistedWallets(txDocs);

      // Check for high-value alerts
      await this.checkForAlerts(txDocs);

    } catch (error) {
      if (error.code === 11000) {
        // Duplicate key error - some transactions already exist
        logger.debug('Some transactions already exist in database');
      } else {
        logger.error('Error storing transactions:', error);
        throw error;
      }
    }
  }

  /**
   * Analyze wallets that are on the watchlist
   */
  async analyzeWatchlistedWallets(transactions) {
    const watchlistedAddresses = new Set();

    for (const tx of transactions) {
      if (this.isWatchlisted(tx.from)) {
        watchlistedAddresses.add(tx.from);
      }
      if (tx.to && this.isWatchlisted(tx.to)) {
        watchlistedAddresses.add(tx.to);
      }
    }

    // Analyze each watchlisted wallet
    for (const address of watchlistedAddresses) {
      try {
        await riskAnalyzer.analyzeWallet(address);
        logger.info(`Analyzed watchlisted wallet: ${address}`);
      } catch (error) {
        logger.error(`Error analyzing wallet ${address}:`, error);
      }
    }
  }

  /**
   * Check for conditions that should trigger alerts
   */
  async checkForAlerts(transactions) {
    for (const tx of transactions) {
      try {
        // High-value transfer alert
        if (tx.valueInEther >= this.thresholds.highValueEther) {
          await alertService.createLargeTransferAlert(tx);
        }

        // Watchlisted wallet interaction
        if (tx.isWatchlisted) {
          await alertService.createFlaggedInteractionAlert(tx.from, tx.to, tx);
        }

      } catch (error) {
        logger.error(`Error creating alert for transaction ${tx.hash}:`, error);
      }
    }
  }

  /**
   * Process missed blocks in the background
   */
  async processMissedBlocks() {
    if (this.missedBlockQueue.length === 0) return;

    logger.info(`Processing ${this.missedBlockQueue.length} missed blocks...`);

    // Process in batches to avoid overwhelming the system
    const batchSize = 5;
    
    while (this.missedBlockQueue.length > 0) {
      const batch = this.missedBlockQueue.splice(0, batchSize);
      
      for (const blockNumber of batch) {
        try {
          await this.enforceRateLimit();
          
          const block = await this.provider.getBlock(blockNumber, true);
          
          if (block) {
            const filteredTransactions = this.filterTransactions(block.transactions);
            
            if (filteredTransactions.length > 0) {
              await this.storeTransactions(filteredTransactions, block);
            }
            
            this.stats.missedBlocksRecovered++;
            logger.info(`Recovered missed block ${blockNumber}`);
          }
        } catch (error) {
          logger.error(`Error processing missed block ${blockNumber}:`, error);
          // Re-queue if failed
          this.missedBlockQueue.push(blockNumber);
        }
      }

      // Small delay between batches
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    logger.info('Finished processing missed blocks');
  }

  /**
   * Enforce rate limiting between requests
   */
  async enforceRateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimitDelay) {
      const delay = this.rateLimitDelay - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Handle reconnection with exponential backoff
   */
  async handleReconnection() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      logger.error('Max reconnection attempts reached. Stopping monitor.');
      this.stop();
      return;
    }

    this.reconnectAttempts++;
    this.stats.reconnections++;
    
    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
      this.maxReconnectDelay
    );

    logger.info(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    await new Promise(resolve => setTimeout(resolve, delay));

    await this.connect();
  }

  /**
   * Add address to watchlist
   */
  addToWatchlist(address) {
    if (!address) return false;
    this.watchlist.add(address.toLowerCase());
    logger.info(`Added ${address} to watchlist`);
    return true;
  }

  /**
   * Remove address from watchlist
   */
  removeFromWatchlist(address) {
    if (!address) return false;
    const removed = this.watchlist.delete(address.toLowerCase());
    if (removed) {
      logger.info(`Removed ${address} from watchlist`);
    }
    return removed;
  }

  /**
   * Get current watchlist
   */
  getWatchlist() {
    return Array.from(this.watchlist);
  }

  /**
   * Update thresholds
   */
  updateThresholds(newThresholds) {
    this.thresholds = { ...this.thresholds, ...newThresholds };
    logger.info('Updated thresholds:', this.thresholds);
  }

  /**
   * Log current statistics
   */
  logStats() {
    const uptime = this.stats.startTime 
      ? Math.floor((Date.now() - this.stats.startTime) / 1000)
      : 0;

    logger.info('WebSocket Monitor Stats:', {
      uptime: `${uptime}s`,
      blocksProcessed: this.stats.blocksProcessed,
      transactionsStored: this.stats.transactionsStored,
      watchlistHits: this.stats.watchlistHits,
      reconnections: this.stats.reconnections,
      missedBlocksRecovered: this.stats.missedBlocksRecovered,
      currentBlock: this.lastProcessedBlock,
      watchlistSize: this.watchlist.size
    });
  }

  /**
   * Get current statistics
   */
  getStats() {
    return {
      ...this.stats,
      uptime: this.stats.startTime 
        ? Math.floor((Date.now() - this.stats.startTime) / 1000)
        : 0,
      currentBlock: this.lastProcessedBlock,
      isRunning: this.isRunning,
      watchlistSize: this.watchlist.size,
      missedBlocksQueued: this.missedBlockQueue.length
    };
  }

  /**
   * Stop the WebSocket monitor
   */
  async stop() {
    if (!this.isRunning) {
      logger.warn('WebSocket monitor is not running');
      return;
    }

    logger.info('Stopping WebSocket monitor...');
    this.isRunning = false;

    if (this.provider) {
      // Remove all listeners
      this.provider.removeAllListeners();
      
      // Destroy the WebSocket connection
      if (this.provider.websocket) {
        this.provider.websocket.close();
      }
      
      this.provider = null;
    }

    this.logStats();
    logger.info('WebSocket monitor stopped successfully');
  }
}

// Create singleton instance
const websocketMonitor = new WebSocketMonitor();

module.exports = websocketMonitor;
