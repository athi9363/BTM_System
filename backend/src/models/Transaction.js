const mongoose = require('mongoose');

/**
 * Transaction Schema
 * Stores blockchain transactions with metadata
 */
const transactionSchema = new mongoose.Schema(
  {
    // Transaction identifiers
    hash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    blockNumber: {
      type: Number,
      required: true,
      index: true,
    },
    blockHash: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      required: true,
      index: true,
    },

    // Transaction participants
    from: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    to: {
      type: String,
      lowercase: true,
      index: true,
      default: null, // Contract creation has no 'to' address
    },

    // Transaction details
    value: {
      type: String, // Store as string to preserve precision
      required: true,
    },
    valueInEther: {
      type: Number,
      required: true,
      index: true,
    },
    gasPrice: {
      type: String,
      default: '0',
    },
    gasUsed: {
      type: Number,
    },
    gasLimit: {
      type: Number,
      default: 21000,
    },
    nonce: {
      type: Number,
      default: 0,
    },

    // Transaction status
    status: {
      type: String,
      enum: ['success', 'failed', 'pending'],
      default: 'pending',
    },

    // Chain identifier (ethereum, polygon, etc.)
    chain: {
      type: String,
      default: 'ethereum',
      lowercase: true,
    },

    // Watchlist flag for high-priority monitoring
    isWatchlisted: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Contract interaction
    isContractCreation: {
      type: Boolean,
      default: false,
    },
    contractAddress: {
      type: String,
      lowercase: true,
    },

    // Input data
    input: {
      type: String,
      default: '0x',
    },
    methodId: {
      type: String, // First 10 chars of input (function selector)
    },
    decodedInput: {
      type: Object, // Decoded function call parameters
      default: null,
    },

    // Chain information
    chainId: {
      type: Number,
      default: 137, // Polygon mainnet
      index: true,
    },
    network: {
      type: String,
      default: 'polygon',
    },

    // Enhanced transaction metadata
    transactionType: {
      type: String,
      enum: ['transfer', 'contract_call', 'contract_creation', 'token_transfer', 'nft_transfer', 'defi_swap', 'unknown'],
      default: 'unknown',
    },
    
    // Token transfer details (for ERC20/ERC721 transfers)
    tokenTransfers: [{
      tokenAddress: String,
      tokenName: String,
      tokenSymbol: String,
      tokenType: String, // 'ERC20', 'ERC721', 'ERC1155'
      from: String,
      to: String,
      value: String,
      tokenId: String, // For NFTs
    }],

    // Internal transactions (contract-to-contract)
    internalTransactions: [{
      from: String,
      to: String,
      value: String,
      gasUsed: Number,
      type: String, // 'call', 'delegatecall', 'staticcall', 'create'
    }],

    // Contract details
    contractName: {
      type: String,
    },
    contractVerified: {
      type: Boolean,
      default: false,
    },
    
    // Function call details
    functionName: {
      type: String,
    },
    functionSignature: {
      type: String,
    },

    // Risk indicators
    riskFlags: [{
      type: String,
      flag: String,
      severity: String,
      description: String,
      detectedAt: Date,
    }],
    riskScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    // Transaction patterns
    isHighValue: {
      type: Boolean,
      default: false,
    },
    isRapidTransaction: {
      type: Boolean,
      default: false,
    },
    isOddHours: {
      type: Boolean,
      default: false,
    },

    // Related addresses
    interactedContracts: [String], // All contracts interacted with
    relatedAddresses: [String], // All addresses involved (including token transfers)

    // Analysis metadata
    analyzed: {
      type: Boolean,
      default: false,
      index: true,
    },
    analyzedAt: {
      type: Date,
    },
    enriched: {
      type: Boolean,
      default: false,
      index: true,
    },
    enrichedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for common queries
transactionSchema.index({ from: 1, timestamp: -1 });
transactionSchema.index({ to: 1, timestamp: -1 });
transactionSchema.index({ blockNumber: 1, timestamp: -1 });
transactionSchema.index({ valueInEther: -1, timestamp: -1 }); // For whale tracking
transactionSchema.index({ analyzed: 1, timestamp: -1 });

// Virtual for transaction fee
transactionSchema.virtual('transactionFee').get(function () {
  if (this.gasUsed && this.gasPrice) {
    return (BigInt(this.gasUsed) * BigInt(this.gasPrice)).toString();
  }
  return '0';
});

// Method to mark as analyzed
transactionSchema.methods.markAnalyzed = function () {
  this.analyzed = true;
  this.analyzedAt = new Date();
  return this.save();
};

module.exports = mongoose.model('Transaction', transactionSchema);
