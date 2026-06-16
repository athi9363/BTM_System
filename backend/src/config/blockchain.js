const { ethers } = require('ethers');
const logger = require('../utils/logger');

/**
 * Blockchain connection configuration
 * Manages RPC provider with fallback and retry logic
 */
class BlockchainConfig {
  constructor() {
    this.provider = null;
    this.wsProvider = null;
    this.network = null;
    this.chainId = null;
  }

  /**
   * Initialize blockchain provider
   */
  async initialize() {
    try {
      const rpcUrl = process.env.ACTIVE_CHAIN === 'polygon' 
        ? process.env.POLYGON_RPC_URL 
        : process.env.ETHEREUM_RPC_URL;

      const wsUrl = process.env.ACTIVE_CHAIN === 'polygon'
        ? process.env.POLYGON_WS_URL
        : process.env.ETHEREUM_WS_URL;

      if (!rpcUrl) {
        throw new Error('RPC URL not configured in environment variables');
      }

      // Create provider with retry configuration
      this.provider = new ethers.JsonRpcProvider(rpcUrl, undefined, {
        staticNetwork: true,
        batchMaxCount: 1 // Disable batching for better error handling
      });

      // Initialize WebSocket provider if configured
      if (wsUrl) {
        try {
          this.wsProvider = new ethers.WebSocketProvider(wsUrl);
          
          // Handle connection errors gracefully without crashing the Node process
          if (this.wsProvider.websocket) {
            this.wsProvider.websocket.on('error', (error) => {
              logger.error('⚠️ WebSocket provider error (degrading to HTTP polling):', error.message);
              this.wsProvider = null;
            });
          }
          
          logger.info('📡 WebSocket RPC provider connected');
        } catch (wsError) {
          logger.warn('⚠️ Failed to initialize WebSocket provider, falling back to HTTP only:', wsError.message);
          this.wsProvider = null;
        }
      }

      // Get network information
      this.network = await this.provider.getNetwork();
      this.chainId = Number(this.network.chainId);

      logger.info(`✅ Connected to ${this.network.name} (Chain ID: ${this.chainId})`);

      return this.provider;
    } catch (error) {
      logger.error('Failed to initialize blockchain provider:', error.message);
      throw error;
    }
  }

  /**
   * Get current provider
   */
  getProvider() {
    if (!this.provider) {
      throw new Error('Blockchain provider not initialized');
    }
    return this.provider;
  }

  /**
   * Get latest block number with retry
   */
  async getLatestBlockNumber(retries = 3) {
    for (let i = 0; i < retries; i++) {
      try {
        const blockNumber = await this.provider.getBlockNumber();
        return blockNumber;
      } catch (error) {
        logger.warn(`Failed to get block number (attempt ${i + 1}/${retries}):`, error.message);
        
        if (i === retries - 1) {
          throw error;
        }
        
        // Wait before retry (exponential backoff)
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
      }
    }
  }

  /**
   * Get block with transactions
   */
  async getBlockWithTransactions(blockNumber, retries = 3) {
    for (let i = 0; i < retries; i++) {
      try {
        const block = await this.provider.getBlock(blockNumber, true);
        return block;
      } catch (error) {
        logger.warn(`Failed to get block ${blockNumber} (attempt ${i + 1}/${retries}):`, error.message);
        
        if (i === retries - 1) {
          throw error;
        }
        
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
      }
    }
  }

  /**
   * Get transaction receipt
   */
  async getTransactionReceipt(txHash, retries = 3) {
    // Skip if no valid hash provided (pending transactions may have null hash)
    if (!txHash) {
      return null;
    }
    for (let i = 0; i < retries; i++) {
      try {
        const receipt = await this.provider.getTransactionReceipt(txHash);
        return receipt;
      } catch (error) {
        logger.warn(`Failed to get receipt for ${txHash} (attempt ${i + 1}/${retries}):`, error.message);
        
        if (i === retries - 1) {
          throw error;
        }
        
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
      }
    }
  }

  /**
   * Format Ether value
   */
  formatEther(value) {
    return ethers.formatEther(value);
  }

  /**
   * Parse Ether value
   */
  parseEther(value) {
    return ethers.parseEther(value.toString());
  }
}

module.exports = new BlockchainConfig();
