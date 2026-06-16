const mongoose = require('mongoose');

/**
 * Alert Schema
 * Stores risk alerts and notifications
 */
const alertSchema = new mongoose.Schema(
  {
    // Alert identification
    alertId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    // Associated wallet
    walletAddress: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },

    // Alert details
    type: {
      type: String,
      required: true,
      enum: [
        'high_risk_score',
        'rapid_transactions',
        'large_transfer',
        'flagged_interaction',
        'new_wallet_activity',
        'suspicious_pattern',
        'whale_movement',
        'contract_deployment',
        'suspicious_pending_tx',
        'CIRCULAR_FLOW',
        'MIXER_PATTERN',
        'HIGH_RISK_WALLET',
      ],
      index: true,
    },
    severity: {
      type: String,
      required: true,
      enum: ['low', 'medium', 'high', 'critical'],
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },

    // Human-readable explanation of why the alert fired
    report: {
      type: String,
    },

    // Risk information
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    threshold: {
      type: Number, // The threshold that was exceeded
    },

    // Trigger data
    triggerTransaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
    },
    triggerData: {
      type: mongoose.Schema.Types.Mixed, // Flexible data structure for various trigger types
    },

    // Status
    status: {
      type: String,
      enum: ['new', 'acknowledged', 'investigating', 'resolved', 'false_positive'],
      default: 'new',
      index: true,
    },
    acknowledgedAt: {
      type: Date,
    },
    acknowledgedBy: {
      type: String,
    },
    resolvedAt: {
      type: Date,
    },
    resolution: {
      type: String,
    },

    // Notification
    notificationSent: {
      type: Boolean,
      default: false,
      index: true,
    },
    notificationSentAt: {
      type: Date,
    },
    notificationMethod: {
      type: String,
      enum: ['email', 'ui', 'webhook'],
    },

    // Related alerts (for grouping similar alerts)
    relatedAlerts: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Alert',
    }],

    // Chain information
    chainId: {
      type: Number,
      default: 137, // Polygon mainnet
    },
    network: {
      type: String,
      default: 'polygon',
    },

    // Metadata
    metadata: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes
alertSchema.index({ walletAddress: 1, createdAt: -1 });
alertSchema.index({ type: 1, severity: 1, createdAt: -1 });
alertSchema.index({ status: 1, severity: 1, createdAt: -1 });
alertSchema.index({ notificationSent: 1, createdAt: -1 });

// Method to acknowledge alert
alertSchema.methods.acknowledge = function (acknowledgedBy) {
  this.status = 'acknowledged';
  this.acknowledgedAt = new Date();
  this.acknowledgedBy = acknowledgedBy;
  return this.save();
};

// Method to resolve alert
alertSchema.methods.resolve = function (resolution) {
  this.status = 'resolved';
  this.resolvedAt = new Date();
  this.resolution = resolution;
  return this.save();
};

// Method to mark notification as sent
alertSchema.methods.markNotificationSent = function (method) {
  this.notificationSent = true;
  this.notificationSentAt = new Date();
  this.notificationMethod = method;
  return this.save();
};

// Static method to get active alerts
alertSchema.statics.getActiveAlerts = async function (walletAddress) {
  const query = {
    status: { $in: ['new', 'acknowledged', 'investigating'] },
  };
  
  if (walletAddress) {
    query.walletAddress = walletAddress.toLowerCase();
  }

  return this.find(query)
    .sort({ createdAt: -1 })
    .populate('triggerTransaction')
    .exec();
};

// Static method to get alerts by severity
alertSchema.statics.getBySeverity = async function (severity, limit = 50) {
  return this.find({ severity })
    .sort({ createdAt: -1 })
    .limit(limit)
    .exec();
};

module.exports = mongoose.model('Alert', alertSchema);
