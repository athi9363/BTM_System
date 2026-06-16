/**
 * Pending Transaction Model
 * Stores mempool transactions before confirmation
 */

const mongoose = require('mongoose');

const pendingTransactionSchema = new mongoose.Schema(
  {
    hash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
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
      default: null,
    },
    value: {
      type: String,
      required: true,
    },
    valueInEther: {
      type: Number,
      required: true,
      index: true,
    },
    gasPrice: {
      type: String,
    },
    gasLimit: {
      type: Number,
    },
    nonce: {
      type: Number,
    },
    data: {
      type: String,
    },
    chainId: {
      type: Number,
      required: true,
      index: true,
    },
    
    // Timing
    firstSeenAt: {
      type: Date,
      required: true,
      index: true,
    },
    confirmedAt: {
      type: Date,
    },
    droppedAt: {
      type: Date,
    },
    blockNumber: {
      type: Number,
    },
    
    // Status: pending, confirmed, dropped, replaced
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'dropped', 'replaced'],
      default: 'pending',
      index: true,
    },
    
    // Risk analysis
    riskFlags: [{
      type: String,
    }],
    riskScore: {
      type: Number,
      default: 0,
      index: true,
    },
    
    // Confirmation tracking
    confirmationTime: {
      type: Number, // milliseconds from first seen to confirmation
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes
pendingTransactionSchema.index({ status: 1, firstSeenAt: -1 });
pendingTransactionSchema.index({ chainId: 1, status: 1 });
pendingTransactionSchema.index({ riskScore: -1, status: 1 });

// Calculate confirmation time on save
pendingTransactionSchema.pre('save', function(next) {
  if (this.confirmedAt && this.firstSeenAt) {
    this.confirmationTime = this.confirmedAt.getTime() - this.firstSeenAt.getTime();
  }
  next();
});

// TTL index to auto-delete old confirmed/dropped transactions after 7 days
pendingTransactionSchema.index(
  { confirmedAt: 1 },
  { expireAfterSeconds: 7 * 24 * 60 * 60, partialFilterExpression: { status: 'confirmed' } }
);

module.exports = mongoose.model('PendingTransaction', pendingTransactionSchema);
