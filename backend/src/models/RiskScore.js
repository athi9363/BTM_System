const mongoose = require('mongoose');

/**
 * Risk Score Schema
 * Stores historical risk scores for wallets
 */
const riskScoreSchema = new mongoose.Schema(
  {
    walletAddress: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },

    // Risk score details
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      index: true,
    },
    level: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: true,
      index: true,
    },

    // Score breakdown
    factors: {
      transactionFrequency: {
        score: { type: Number, default: 0 },
        weight: { type: Number, default: 0.15 },
      },
      transactionVolume: {
        score: { type: Number, default: 0 },
        weight: { type: Number, default: 0.25 },
      },
      smallTransferPattern: {
        score: { type: Number, default: 0 },
        weight: { type: Number, default: 0.15 },
      },
      newWalletLargeTransfer: {
        score: { type: Number, default: 0 },
        weight: { type: Number, default: 0.20 },
      },
      flaggedWalletInteraction: {
        score: { type: Number, default: 0 },
        weight: { type: Number, default: 0.25 },
      },
    },

    // Contributing indicators
    indicators: [{
      type: {
        type: String,
        enum: [
          'high_frequency',
          'high_volume',
          'rapid_small_transfers',
          'new_wallet_activity',
          'flagged_interaction',
          'contract_interaction',
          'unusual_pattern',
        ],
      },
      severity: {
        type: String,
        enum: ['low', 'medium', 'high'],
      },
      description: String,
    }],

    // Analysis metadata
    analyzedTransactions: {
      type: Number,
      default: 0,
    },
    analysisWindow: {
      startDate: Date,
      endDate: Date,
    },
    
    // Chain information
    chainId: {
      type: Number,
      default: 137, // Polygon mainnet
    },
    network: {
      type: String,
      default: 'polygon',
    },

    // Calculation metadata
    calculatedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    version: {
      type: String, // Algorithm version for tracking model changes
      default: '1.0',
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for queries
riskScoreSchema.index({ walletAddress: 1, calculatedAt: -1 });
riskScoreSchema.index({ level: 1, calculatedAt: -1 });
riskScoreSchema.index({ score: -1, calculatedAt: -1 });

// Method to add indicator
riskScoreSchema.methods.addIndicator = function (type, severity, description) {
  this.indicators.push({
    type,
    severity,
    description,
  });
  return this;
};

// Static method to get latest score for wallet
riskScoreSchema.statics.getLatestScore = async function (walletAddress) {
  return this.findOne({ walletAddress: walletAddress.toLowerCase() })
    .sort({ calculatedAt: -1 })
    .exec();
};

// Static method to get score history
riskScoreSchema.statics.getScoreHistory = async function (walletAddress, limit = 30) {
  return this.find({ walletAddress: walletAddress.toLowerCase() })
    .sort({ calculatedAt: -1 })
    .limit(limit)
    .exec();
};

module.exports = mongoose.model('RiskScore', riskScoreSchema);
