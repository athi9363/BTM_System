const logger = require('../utils/logger');
const Transaction = require('../models/Transaction');
const { ethers } = require('ethers');

/**
 * Transaction Enrichment Service
 * Enriches transaction data with additional details for better detection
 */
class TransactionEnrichmentService {
  constructor() {
    this.provider = null;
    
    // Common ERC20 function signatures
    this.functionSignatures = {
      '0xa9059cbb': 'transfer(address,uint256)',
      '0x23b872dd': 'transferFrom(address,address,uint256)',
      '0x095ea7b3': 'approve(address,uint256)',
      '0x40c10f19': 'mint(address,uint256)',
      '0x42966c68': 'burn(uint256)',
      '0xa0712d68': 'mint(uint256)',
      '0x70a08231': 'balanceOf(address)',
      '0xdd62ed3e': 'allowance(address,address)',
      '0x18160ddd': 'totalSupply()',
      '0x06fdde03': 'name()',
      '0x95d89b41': 'symbol()',
      '0x313ce567': 'decimals()',
      // DEX functions
      '0x38ed1739': 'swapExactTokensForTokens',
      '0x7ff36ab5': 'swapExactETHForTokens',
      '0x18cbafe5': 'swapExactTokensForETH',
      '0xfb3bdb41': 'swapETHForExactTokens',
      '0x5c11d795': 'swapExactTokensForTokensSupportingFeeOnTransferTokens',
      '0xb6f9de95': 'swapExactETHForTokensSupportingFeeOnTransferTokens',
      '0x791ac947': 'swapExactTokensForETHSupportingFeeOnTransferTokens',
    };

    // Transaction type patterns
    this.typePatterns = {
      SIMPLE_TRANSFER: /^0x$/,
      ERC20_TRANSFER: /^0xa9059cbb/,
      ERC20_APPROVE: /^0x095ea7b3/,
      DEX_SWAP: /^0x(38ed1739|7ff36ab5|18cbafe5|fb3bdb41|5c11d795|b6f9de95|791ac947)/,
      NFT_TRANSFER: /^0x(42842e0e|b88d4fde|f242432a)/, // safeTransferFrom
    };
  }

  /**
   * Initialize with provider
   */
  initialize(provider) {
    this.provider = provider;
  }

  /**
   * Enrich a transaction with additional details
   */
  async enrichTransaction(txHash) {
    try {
      const transaction = await Transaction.findOne({ hash: txHash });
      if (!transaction) {
        throw new Error('Transaction not found');
      }

      // Skip if already enriched recently (within 1 hour)
      if (
        transaction.enriched &&
        transaction.enrichedAt &&
        Date.now() - new Date(transaction.enrichedAt).getTime() < 3600000
      ) {
        logger.info(`Transaction ${txHash} already enriched recently`);
        return transaction;
      }

      logger.info(`Enriching transaction ${txHash}`);

      // Determine transaction type
      const transactionType = this.determineTransactionType(transaction);
      
      // Extract method information
      const methodInfo = this.extractMethodInfo(transaction.input);
      
      // Detect patterns
      const patterns = this.detectPatterns(transaction);
      
      // Identify related addresses
      const relatedAddresses = this.extractRelatedAddresses(transaction);

      // Update transaction
      await Transaction.findByIdAndUpdate(transaction._id, {
        transactionType,
        methodId: methodInfo.methodId,
        functionSignature: methodInfo.signature,
        functionName: methodInfo.name,
        isHighValue: patterns.isHighValue,
        isRapidTransaction: patterns.isRapid,
        isOddHours: patterns.isOddHours,
        relatedAddresses,
        enriched: true,
        enrichedAt: new Date(),
      });

      logger.info(`Transaction ${txHash} enriched successfully`);

      // Return updated transaction
      return await Transaction.findOne({ hash: txHash });
    } catch (error) {
      logger.error(`Error enriching transaction ${txHash}:`, error);
      throw error;
    }
  }

  /**
   * Batch enrich multiple transactions
   */
  async enrichBatch(txHashes) {
    const results = [];
    for (const hash of txHashes) {
      try {
        const enriched = await this.enrichTransaction(hash);
        results.push({ hash, success: true, data: enriched });
      } catch (error) {
        results.push({ hash, success: false, error: error.message });
      }
    }
    return results;
  }

  /**
   * Determine transaction type based on input data
   */
  determineTransactionType(transaction) {
    const { input, to, isContractCreation, value } = transaction;

    if (isContractCreation) {
      return 'contract_creation';
    }

    if (!input || input === '0x') {
      return value === '0' ? 'unknown' : 'transfer';
    }

    // Check against patterns
    for (const [type, pattern] of Object.entries(this.typePatterns)) {
      if (pattern.test(input)) {
        switch (type) {
          case 'ERC20_TRANSFER':
          case 'ERC20_APPROVE':
            return 'token_transfer';
          case 'DEX_SWAP':
            return 'defi_swap';
          case 'NFT_TRANSFER':
            return 'nft_transfer';
          default:
            return 'contract_call';
        }
      }
    }

    return 'contract_call';
  }

  /**
   * Extract method information from input data
   */
  extractMethodInfo(input) {
    if (!input || input === '0x' || input.length < 10) {
      return { methodId: null, signature: null, name: null };
    }

    const methodId = input.substring(0, 10);
    const signature = this.functionSignatures[methodId];
    const name = signature ? signature.split('(')[0] : null;

    return { methodId, signature, name };
  }

  /**
   * Detect transaction patterns
   */
  detectPatterns(transaction) {
    const { valueInEther, timestamp, from } = transaction;

    // High value threshold (>= 100 ETH/MATIC)
    const isHighValue = valueInEther >= 100;

    // Odd hours: 11 PM - 5 AM in UTC
    const hour = new Date(timestamp).getUTCHours();
    const isOddHours = hour >= 23 || hour <= 5;

    // Note: isRapid requires historical data, default to false for now
    const isRapid = false;

    return { isHighValue, isOddHours, isRapid };
  }

  /**
   * Extract all related addresses from transaction
   */
  extractRelatedAddresses(transaction) {
    const addresses = new Set();
    
    addresses.add(transaction.from.toLowerCase());
    if (transaction.to) {
      addresses.add(transaction.to.toLowerCase());
    }
    if (transaction.contractAddress) {
      addresses.add(transaction.contractAddress.toLowerCase());
    }

    // Add addresses from token transfers
    if (transaction.tokenTransfers && transaction.tokenTransfers.length > 0) {
      transaction.tokenTransfers.forEach((transfer) => {
        if (transfer.tokenAddress) addresses.add(transfer.tokenAddress.toLowerCase());
        if (transfer.from) addresses.add(transfer.from.toLowerCase());
        if (transfer.to) addresses.add(transfer.to.toLowerCase());
      });
    }

    // Add addresses from internal transactions
    if (transaction.internalTransactions && transaction.internalTransactions.length > 0) {
      transaction.internalTransactions.forEach((internal) => {
        if (internal.from) addresses.add(internal.from.toLowerCase());
        if (internal.to) addresses.add(internal.to.toLowerCase());
      });
    }

    return Array.from(addresses);
  }

  /**
   * Auto-enrich unenriched transactions
   */
  async autoEnrichPending() {
    try {
      const unenriched = await Transaction.find({
        enriched: { $ne: true },
        analyzed: true, // Only enrich analyzed transactions
      })
        .limit(50)
        .select('hash');

      if (unenriched.length === 0) {
        return { enriched: 0 };
      }

      logger.info(`Auto-enriching ${unenriched.length} transactions`);

      const hashes = unenriched.map((tx) => tx.hash);
      const results = await this.enrichBatch(hashes);

      const successCount = results.filter((r) => r.success).length;
      logger.info(`Auto-enriched ${successCount}/${unenriched.length} transactions`);

      return { total: unenriched.length, enriched: successCount };
    } catch (error) {
      logger.error('Error in auto-enrich:', error);
      return { enriched: 0, error: error.message };
    }
  }

  /**
   * Decode transaction input data (basic decoding)
   */
  decodeInput(input, signature) {
    try {
      if (!input || input === '0x' || !signature) {
        return null;
      }

      // Extract function parameters from signature
      const match = signature.match(/\(([^)]+)\)/);
      if (!match) return null;

      const paramTypes = match[1].split(',');
      const data = '0x' + input.substring(10); // Remove method ID

      // Use ethers to decode
      const abiCoder = new ethers.AbiCoder();
      const decoded = abiCoder.decode(paramTypes, data);

      // Convert to object
      const result = {};
      paramTypes.forEach((type, idx) => {
        const key = `param${idx}_${type}`;
        result[key] = decoded[idx].toString();
      });

      return result;
    } catch (error) {
      logger.error('Error decoding input:', error);
      return null;
    }
  }

  /**
   * Add risk flags to a transaction
   */
  async addRiskFlag(txHash, flag, severity, description) {
    try {
      const transaction = await Transaction.findOne({ hash: txHash });
      if (!transaction) {
        throw new Error('Transaction not found');
      }

      const riskFlag = {
        flag,
        severity,
        description,
        detectedAt: new Date(),
      };

      transaction.riskFlags = transaction.riskFlags || [];
      transaction.riskFlags.push(riskFlag);

      await transaction.save();
      logger.info(`Added risk flag "${flag}" to transaction ${txHash}`);

      return transaction;
    } catch (error) {
      logger.error(`Error adding risk flag to transaction ${txHash}:`, error);
      throw error;
    }
  }
}

module.exports = new TransactionEnrichmentService();
