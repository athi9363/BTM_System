const mongoose = require('mongoose');

/**
 * Wallet Profile Schema
 * Stores aggregated wallet data and behavior patterns
 */
const walletProfileSchema = new mongoose.Schema(
  {
    address: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      index: true,
    },

    // Activity metrics
    firstSeenAt: {
      type: Date,
      required: true,
      index: true,
    },
    lastSeenAt: {
      type: Date,
      required: true,
      index: true,
    },
    totalTransactions: {
      type: Number,
      default: 0,
      index: true,
    },
    transactionsSent: {
      type: Number,
      default: 0,
    },
    transactionsReceived: {
      type: Number,
      default: 0,
    },

    // Volume metrics (in Ether)
    totalVolumeSent: {
      type: Number,
      default: 0,
      index: true,
    },
    totalVolumeReceived: {
      type: Number,
      default: 0,
    },
    totalVolume: {
      type: Number,
      default: 0,
      index: true,
    },
    averageTransactionValue: {
      type: Number,
      default: 0,
    },
    largestTransaction: {
      type: Number,
      default: 0,
    },

    // Behavior patterns
    activeHours: {
      type: [Number], // Array of hours (0-23) when wallet is most active
      default: [],
    },
    activeDays: {
      type: Number, // Number of unique days with activity
      default: 0,
    },
    averageDailyTransactions: {
      type: Number,
      default: 0,
    },

    // Interaction patterns
    uniqueAddressesInteracted: {
      type: Number,
      default: 0,
    },
    mostFrequentRecipient: {
      type: String,
      lowercase: true,
    },
    mostFrequentSender: {
      type: String,
      lowercase: true,
    },

    // Contract interaction
    contractInteractions: {
      type: Number,
      default: 0,
    },
    contractsDeployed: {
      type: Number,
      default: 0,
    },

    // Risk indicators
    hasInteractedWithFlaggedWallet: {
      type: Boolean,
      default: false,
      index: true,
    },
    flaggedWalletInteractions: {
      type: Number,
      default: 0,
    },
    suspiciousPatterns: [{
      pattern: String, // e.g., 'rapid_small_transfers', 'new_wallet_large_tx'
      detectedAt: Date,
      severity: {
        type: String,
        enum: ['low', 'medium', 'high'],
      },
    }],

    // Labels and tags
    labels: [{
      type: String,
      enum: ['exchange', 'whale', 'new', 'flagged', 'contract', 'mixer', 'defi'],
    }],
    isContract: {
      type: Boolean,
      default: false,
      index: true,
    },
    isFlagged: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Current risk score
    currentRiskScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
      index: true,
    },
    riskLevel: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low',
      index: true,
    },
    lastRiskAnalysis: {
      type: Date,
    },

    // Metadata
    chainId: {
      type: Number,
      required: true,
    },
    network: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes
walletProfileSchema.index({ currentRiskScore: -1, totalVolume: -1 });
walletProfileSchema.index({ network: 1, isFlagged: 1 });
walletProfileSchema.index({ lastSeenAt: -1, currentRiskScore: -1 });

// Method to update activity
walletProfileSchema.methods.updateActivity = function (transaction, isSender) {
  const now = new Date();
  
  if (!this.firstSeenAt || transaction.timestamp < this.firstSeenAt) {
    this.firstSeenAt = transaction.timestamp;
  }
  
  if (!this.lastSeenAt || transaction.timestamp > this.lastSeenAt) {
    this.lastSeenAt = transaction.timestamp;
  }

  this.totalTransactions += 1;
  
  if (isSender) {
    this.transactionsSent += 1;
    this.totalVolumeSent += transaction.valueInEther;
  } else {
    this.transactionsReceived += 1;
    this.totalVolumeReceived += transaction.valueInEther;
  }

  this.totalVolume = this.totalVolumeSent + this.totalVolumeReceived;
  this.averageTransactionValue = this.totalVolume / this.totalTransactions;
  
  if (transaction.valueInEther > this.largestTransaction) {
    this.largestTransaction = transaction.valueInEther;
  }

  // Track active hours
  const hour = transaction.timestamp.getHours();
  if (!this.activeHours.includes(hour)) {
    this.activeHours.push(hour);
  }

  return this;
};

// Method to add suspicious pattern
walletProfileSchema.methods.addSuspiciousPattern = function (pattern, severity) {
  this.suspiciousPatterns.push({
    pattern,
    severity,
    detectedAt: new Date(),
  });
  return this;
};

// Method to update risk level based on score
walletProfileSchema.methods.updateRiskLevel = function () {
  if (this.currentRiskScore >= 70) {
    this.riskLevel = 'critical';
  } else if (this.currentRiskScore >= 50) {
    this.riskLevel = 'high';
  } else if (this.currentRiskScore >= 30) {
    this.riskLevel = 'medium';
  } else {
    this.riskLevel = 'low';
  }
  this.lastRiskAnalysis = new Date();
  return this;
};

module.exports = mongoose.model('WalletProfile', walletProfileSchema);
