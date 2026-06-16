/**
 * Wallet Relationship Model
 * Stores transaction edges between wallets for graph analysis
 */

const mongoose = require('mongoose');

const walletRelationshipSchema = new mongoose.Schema(
  {
    // Source wallet (sender)
    from: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    // Target wallet (receiver)
    to: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    // Chain identifier
    chainId: {
      type: Number,
      required: true,
      index: true,
    },
    
    // Relationship statistics
    transactionCount: {
      type: Number,
      default: 1,
    },
    totalValue: {
      type: String, // Wei as string for precision
      default: '0',
    },
    totalValueInEther: {
      type: Number,
      default: 0,
    },
    
    // First and last interaction
    firstTransaction: {
      hash: String,
      timestamp: Date,
      value: String,
    },
    lastTransaction: {
      hash: String,
      timestamp: Date,
      value: String,
    },
    
    // Transaction hashes (limited to last 100)
    recentTransactions: [{
      hash: String,
      timestamp: Date,
      value: String,
    }],
    
    // Relationship type classification
    relationshipType: {
      type: String,
      enum: [
        'unknown',
        'one_time',        // Single transaction
        'recurring',       // Regular pattern
        'high_frequency',  // Very frequent
        'high_value',      // Large amounts
        'circular',        // Part of circular flow
        'exchange',        // Known exchange
        'contract',        // Contract interaction
      ],
      default: 'unknown',
    },
    
    // Risk indicators
    riskScore: {
      type: Number,
      default: 0,
      index: true,
    },
    riskFlags: [{
      type: String,
    }],
    
    // Cluster assignment (updated by graph analysis)
    clusterId: {
      type: String,
      index: true,
    },
    
    // Bidirectional flag (has reverse relationship)
    isBidirectional: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index for relationship edge
walletRelationshipSchema.index({ from: 1, to: 1, chainId: 1 }, { unique: true });

// Index for finding all relationships of a wallet
walletRelationshipSchema.index({ from: 1, chainId: 1, transactionCount: -1 });
walletRelationshipSchema.index({ to: 1, chainId: 1, transactionCount: -1 });

// Index for cluster analysis
walletRelationshipSchema.index({ clusterId: 1, chainId: 1 });

// Index for finding high-risk relationships
walletRelationshipSchema.index({ riskScore: -1, chainId: 1 });

// Static method to add or update a relationship
walletRelationshipSchema.statics.addTransaction = async function(from, to, txHash, timestamp, value, valueInEther, chainId) {
  const txData = {
    hash: txHash,
    timestamp,
    value,
  };

  try {
    const result = await this.findOneAndUpdate(
      { from: from.toLowerCase(), to: to.toLowerCase(), chainId },
      {
        $inc: {
          transactionCount: 1,
          totalValueInEther: valueInEther,
        },
        $set: {
          lastTransaction: txData,
        },
        $setOnInsert: {
          firstTransaction: txData,
          totalValue: value,
        },
        $push: {
          recentTransactions: {
            $each: [txData],
            $slice: -100, // Keep only last 100
          },
        },
      },
      { upsert: true, new: true }
    );

    // Classify relationship type based on pattern
    await this.classifyRelationship(result._id);

    return result;
  } catch (error) {
    if (error.code === 11000) {
      // Handle race condition - retry
      return this.findOne({ from: from.toLowerCase(), to: to.toLowerCase(), chainId });
    }
    throw error;
  }
};

// Classify relationship based on transaction patterns
walletRelationshipSchema.statics.classifyRelationship = async function(relationshipId) {
  const rel = await this.findById(relationshipId);
  if (!rel) return;

  let type = 'unknown';
  const flags = [];

  // Classify by transaction count
  if (rel.transactionCount === 1) {
    type = 'one_time';
  } else if (rel.transactionCount >= 50) {
    type = 'high_frequency';
    flags.push('HIGH_FREQUENCY');
  } else if (rel.transactionCount >= 5) {
    type = 'recurring';
  }

  // Check for high value
  if (rel.totalValueInEther >= 1000) {
    type = 'high_value';
    flags.push('HIGH_TOTAL_VALUE');
  }

  // Check for bidirectional
  const reverse = await this.findOne({
    from: rel.to,
    to: rel.from,
    chainId: rel.chainId,
  });

  if (reverse) {
    rel.isBidirectional = true;
    flags.push('BIDIRECTIONAL');
    
    // Check if roughly equal amounts (potential circular)
    const ratio = rel.totalValueInEther / (reverse.totalValueInEther || 1);
    if (ratio >= 0.8 && ratio <= 1.2) {
      type = 'circular';
      flags.push('POTENTIAL_CIRCULAR');
    }
  }

  // Calculate risk score
  let riskScore = 0;
  if (flags.includes('POTENTIAL_CIRCULAR')) riskScore += 30;
  if (flags.includes('HIGH_FREQUENCY')) riskScore += 20;
  if (flags.includes('HIGH_TOTAL_VALUE')) riskScore += 15;

  await this.findByIdAndUpdate(relationshipId, {
    relationshipType: type,
    riskFlags: flags,
    riskScore: Math.min(riskScore, 100),
    isBidirectional: rel.isBidirectional,
  });
};

// Get all relationships for a wallet
walletRelationshipSchema.statics.getWalletRelationships = async function(address, chainId, direction = 'both') {
  const normalizedAddress = address.toLowerCase();
  
  let query = { chainId };
  if (direction === 'outgoing') {
    query.from = normalizedAddress;
  } else if (direction === 'incoming') {
    query.to = normalizedAddress;
  } else {
    query.$or = [
      { from: normalizedAddress },
      { to: normalizedAddress },
    ];
  }

  return this.find(query)
    .sort({ transactionCount: -1 })
    .limit(100);
};

module.exports = mongoose.model('WalletRelationship', walletRelationshipSchema);
