const EventEmitter = require('events');
const Alert = require('../models/Alert');
const WalletProfile = require('../models/WalletProfile');
const RiskScore = require('../models/RiskScore');
const logger = require('../utils/logger');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

/**
 * Alert Service
 * Generates and manages risk alerts
 */
class AlertService extends EventEmitter {
  constructor() {
    super();
    this.emailEnabled = process.env.ENABLE_EMAIL_ALERTS === 'true';
    this.emailTransporter = null;
    this.highRiskThreshold = parseInt(process.env.HIGH_RISK_THRESHOLD) || 70;
    this.mediumRiskThreshold = parseInt(process.env.MEDIUM_RISK_THRESHOLD) || 40;

    
    if (this.emailEnabled) {
      this.initializeEmailTransporter();
    }
  }

  /**
   * Initialize email transporter
   */
  initializeEmailTransporter() {
    try {
      this.emailTransporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: parseInt(process.env.EMAIL_PORT),
        secure: false,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASSWORD,
        },
      });

      logger.info('Email transporter initialized');
    } catch (error) {
      logger.error('Failed to initialize email transporter:', error);
      this.emailEnabled = false;
    }
  }

  /**
   * Generate alert ID
   */
  generateAlertId() {
    return `ALERT-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Build a human-readable explanation for why an alert fired
   */
  buildAlertReport(alertData) {
    const parts = [];

    parts.push(`Severity: ${alertData.severity}`);
    if (alertData.walletAddress) {
      parts.push(`Wallet: ${alertData.walletAddress}`);
    }
    if (alertData.type) {
      parts.push(`Type: ${alertData.type}`);
    }

    switch (alertData.type) {
      case 'high_risk_score': {
        const risk = alertData.triggerData || alertData.metadata || {};
        const factors = risk.factors || {};
        parts.push(`Risk score ${alertData.riskScore}/100 exceeded threshold ${alertData.threshold || this.mediumRiskThreshold}.`);
        const factorLines = Object.entries(factors)
          .map(([name, data]) => `${name}: score ${data.score ?? 'n/a'} (weight ${data.weight ?? 'n/a'})`);
        if (factorLines.length) {
          parts.push(`Contributing factors -> ${factorLines.join('; ')}`);
        }
        if (risk.profile?.labels?.length) {
          parts.push(`Profile labels: ${risk.profile.labels.join(', ')}`);
        }
        break;
      }
      case 'rapid_transactions': {
        const { txCount, timeWindow } = alertData.triggerData || {};
        parts.push(`Observed ${txCount || '?'} transactions within ${timeWindow || '?'} minutes.`);
        break;
      }
      case 'large_transfer': {
        const amount = (alertData.triggerData && alertData.triggerData.amount) || alertData.metadata?.value || null;
        if (amount !== null) {
          parts.push(`Transfer amount: ${amount} MATIC.`);
        }
        if (alertData.triggerData?.txHash) {
          parts.push(`Trigger transaction hash: ${alertData.triggerData.txHash}.`);
        }
        parts.push('Severity based on thresholds: critical > 1000, high > 100, else medium.');
        break;
      }
      case 'flagged_interaction': {
        const flagged = alertData.triggerData?.flaggedAddress;
        if (flagged) {
          parts.push(`Wallet interacted with flagged address ${flagged}.`);
        }
        if (alertData.triggerData?.txHash) {
          parts.push(`Trigger transaction hash: ${alertData.triggerData.txHash}.`);
        }
        break;
      }
      case 'suspicious_pending_tx': {
        const meta = alertData.metadata || {};
        const analysis = meta.analysis || {};
        if (analysis.flags?.length) {
          parts.push(`Flags: ${analysis.flags.join(', ')}.`);
        }
        if (typeof analysis.score === 'number') {
          parts.push(`Analysis score: ${analysis.score}.`);
        }
        if (meta.valueInEther !== undefined) {
          parts.push(`Value: ${meta.valueInEther} ether.`);
        }
        if (meta.from) {
          parts.push(`Sender: ${meta.from}.`);
        }
        break;
      }
      default: {
        const trigger = alertData.triggerData || alertData.metadata;
        if (trigger) {
          parts.push(`Trigger data: ${JSON.stringify(trigger)}`);
        }
      }
    }

    if (alertData.network) {
      parts.push(`Network: ${alertData.network}.`);
    }
    if (alertData.chainId) {
      parts.push(`Chain ID: ${alertData.chainId}.`);
    }

    return parts.join(' ');
  }

  /**
   * Build a richer title for pending TX alerts (helps legacy records)
   */
  buildPendingTitle(alertData) {
    const meta = alertData.metadata || {};
    const analysis = meta.analysis || alertData.triggerData || {};
    const from = meta.from || alertData.walletAddress || 'unknown';
    const to = meta.to || 'contract';
    const value = meta.valueInEther ?? meta.value ?? analysis.amount;
    const flags = analysis.flags || [];

    const parts = [
      'Pending TX',
      `${from} -> ${to}`,
      value !== undefined ? `value ${Number(value).toFixed ? Number(value).toFixed(4) : value}` : null,
      flags.length ? `flags: ${flags.join(', ')}` : null,
    ].filter(Boolean);

    return parts.join(' | ');
  }

  /**
   * Normalize alert before returning to API consumers (adds report/title for older records)
   */
  formatAlert(alert) {
    if (!alert) return alert;

    // Work on a plain object to avoid mutating Mongoose internals
    const obj = typeof alert.toObject === 'function' ? alert.toObject() : { ...alert };

    if (!obj.report) {
      obj.report = this.buildAlertReport(obj);
    }

    if (obj.type === 'suspicious_pending_tx') {
      obj.title = this.buildPendingTitle(obj);
    }

    return obj;
  }

  /**
   * Create a new alert
   */
  async createAlert(alertData) {
    try {
      const payload = {
        alertId: this.generateAlertId(),
        ...alertData,
      };

      payload.report = this.buildAlertReport(payload);

      const alert = new Alert(payload);

      await alert.save();
      logger.info(`🚨 Alert created: ${alert.alertId} - ${alert.title}`);

      // Emit the alert event for real-time subscribers
      this.emit('alert', this.formatAlert(alert));

      // Send notification if enabled
      if (this.emailEnabled && alert.severity !== 'low') {
        await this.sendEmailNotification(alert);
      }

      return alert;
    } catch (error) {
      logger.error('Error creating alert:', error);
      throw error;
    }
  }

  /**
   * Check wallet risk and create alert if needed
   */
  async checkWalletRisk(walletAddress, riskScore, riskData = {}) {
    try {
      walletAddress = walletAddress.toLowerCase();

      // Only create alert if risk exceeds threshold
      if (riskScore < this.mediumRiskThreshold) {
        return null;
      }

      const profile = await WalletProfile.findOne({ address: walletAddress }).exec();
      
      if (!profile) {
        logger.warn(`No profile found for wallet ${walletAddress}`);
        return null;
      }

      // Determine severity
      let severity;
      if (riskScore >= this.highRiskThreshold) {
        severity = 'critical';
      } else if (riskScore >= this.mediumRiskThreshold) {
        severity = 'high';
      } else {
        severity = 'medium';
      }

      // Check if similar alert already exists (avoid duplicates)
      const recentAlert = await Alert.findOne({
        walletAddress,
        type: 'high_risk_score',
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }, // Last 24 hours
        status: { $in: ['new', 'acknowledged'] },
      }).exec();

      if (recentAlert) {
        logger.debug(`Recent alert already exists for ${walletAddress}`);
        return recentAlert;
      }

      // Create alert
      const alert = await this.createAlert({
        walletAddress,
        type: 'high_risk_score',
        severity,
        title: `High Risk Score Detected: ${riskScore}`,
        description: `Wallet ${walletAddress} has a risk score of ${riskScore}. ${this.getRiskDescription(riskData)}`,
        riskScore,
        threshold: this.mediumRiskThreshold,
        triggerData: riskData,
        chainId: profile.chainId,
        network: profile.network,
      });

      return alert;
    } catch (error) {
      logger.error('Error checking wallet risk:', error);
      throw error;
    }
  }

  /**
   * Get risk description from risk data
   */
  getRiskDescription(riskData) {
    const descriptions = [];

    if (riskData.factors) {
      const { factors } = riskData;
      
      if (factors.transactionFrequency?.score > 70) {
        descriptions.push('High transaction frequency detected');
      }
      if (factors.transactionVolume?.score > 70) {
        descriptions.push('Unusually high transaction volume');
      }
      if (factors.smallTransferPattern?.score > 70) {
        descriptions.push('Suspicious small transfer pattern');
      }
      if (factors.newWalletLargeTransfer?.score > 70) {
        descriptions.push('New wallet with large transfers');
      }
      if (factors.flaggedWalletInteraction?.score > 50) {
        descriptions.push('Interactions with flagged wallets');
      }
    }

    return descriptions.join('. ') || 'Multiple risk indicators detected';
  }

  /**
   * Create alert for rapid transactions
   */
  async createRapidTransactionAlert(walletAddress, txCount, timeWindow) {
    try {
      const profile = await WalletProfile.findOne({ address: walletAddress }).exec();
      
      if (!profile) return null;

      const alert = await this.createAlert({
        walletAddress,
        type: 'rapid_transactions',
        severity: txCount > 50 ? 'high' : 'medium',
        title: 'Rapid Transaction Activity',
        description: `Wallet ${walletAddress} executed ${txCount} transactions in ${timeWindow} minutes`,
        triggerData: { txCount, timeWindow },
        chainId: profile.chainId,
        network: profile.network,
      });

      return alert;
    } catch (error) {
      logger.error('Error creating rapid transaction alert:', error);
      throw error;
    }
  }

  /**
   * Create alert for large transfer
   * @param {Object|string} txOrAddress - Transaction object or wallet address
   * @param {number} amount - Optional amount (if txOrAddress is wallet address)
   * @param {Object} transaction - Optional transaction object
   */
  async createLargeTransferAlert(txOrAddress, amount, transaction) {
    try {
      // Handle both call patterns:
      // 1. createLargeTransferAlert(tx) - from websocketMonitor
      // 2. createLargeTransferAlert(walletAddress, amount, transaction) - legacy
      let walletAddress, txAmount, txHash, txData;
      
      if (typeof txOrAddress === 'object' && txOrAddress.hash) {
        // Called with transaction object directly
        walletAddress = txOrAddress.from;
        txAmount = txOrAddress.valueInEther || parseFloat(txOrAddress.value) / 1e18;
        txHash = txOrAddress.hash;
        txData = txOrAddress;
      } else {
        // Called with separate parameters
        walletAddress = txOrAddress;
        txAmount = amount;
        txHash = transaction?.hash;
        txData = transaction;
      }

      const alert = await this.createAlert({
        walletAddress,
        type: 'large_transfer',
        severity: txAmount > 1000 ? 'critical' : txAmount > 100 ? 'high' : 'medium',
        title: 'Large Transfer Detected',
        description: `Wallet ${walletAddress} transferred ${txAmount.toFixed(4)} MATIC`,
        triggerTransaction: txData?._id || null,
        triggerData: { amount: txAmount, txHash },
        chainId: 137, // Polygon mainnet
        network: 'polygon',
      });

      return alert;
    } catch (error) {
      logger.error('Error creating large transfer alert:', error);
      // Don't throw, just log - alerts are non-critical
      return null;
    }
  }

  /**
   * Create alert for flagged wallet interaction
   */
  async createFlaggedInteractionAlert(walletAddress, flaggedAddress, transaction) {
    try {
      const alert = await this.createAlert({
        walletAddress: walletAddress?.toLowerCase(),
        type: 'flagged_interaction',
        severity: 'high',
        title: 'Interaction with Flagged Wallet',
        description: `Wallet ${walletAddress} interacted with flagged wallet ${flaggedAddress}`,
        triggerTransaction: transaction?._id || null,
        triggerData: { flaggedAddress, txHash: transaction?.hash },
        chainId: 137, // Polygon mainnet
        network: 'polygon',
      });

      return alert;
    } catch (error) {
      logger.error('Error creating flagged interaction alert:', error);
      // Don't throw, just log - alerts are non-critical
      return null;
    }
  }

  /**
   * Send email notification
   */
  async sendEmailNotification(alert) {
    if (!this.emailEnabled || !this.emailTransporter) {
      return;
    }

    try {
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: process.env.ALERT_EMAIL_TO,
        subject: `[${alert.severity.toUpperCase()}] ${alert.title}`,
        html: this.generateEmailHTML(alert),
      };

      await this.emailTransporter.sendMail(mailOptions);
      await alert.markNotificationSent('email');
      
      logger.info(`Email notification sent for alert ${alert.alertId}`);
    } catch (error) {
      logger.error('Error sending email notification:', error);
    }
  }

  /**
   * Generate email HTML
   */
  generateEmailHTML(alert) {
    const severityColors = {
      low: '#4CAF50',
      medium: '#FF9800',
      high: '#FF5722',
      critical: '#D32F2F',
    };

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: ${severityColors[alert.severity]}; color: white; padding: 20px; border-radius: 5px 5px 0 0; }
            .content { background: #f9f9f9; padding: 20px; border-radius: 0 0 5px 5px; }
            .field { margin-bottom: 10px; }
            .label { font-weight: bold; }
            .footer { margin-top: 20px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>🚨 ${alert.title}</h2>
            </div>
            <div class="content">
              <div class="field">
                <span class="label">Alert ID:</span> ${alert.alertId}
              </div>
              <div class="field">
                <span class="label">Severity:</span> ${alert.severity.toUpperCase()}
              </div>
              <div class="field">
                <span class="label">Wallet:</span> ${alert.walletAddress}
              </div>
              <div class="field">
                <span class="label">Type:</span> ${alert.type}
              </div>
              ${alert.riskScore ? `
              <div class="field">
                <span class="label">Risk Score:</span> ${alert.riskScore}/100
              </div>
              ` : ''}
              <div class="field">
                <span class="label">Description:</span><br>
                ${alert.description}
              </div>
              <div class="field">
                <span class="label">Time:</span> ${alert.createdAt.toISOString()}
              </div>
              <div class="field">
                <span class="label">Network:</span> ${alert.network}
              </div>
            </div>
            <div class="footer">
              <p>This is an automated alert from the Blockchain Transaction Monitoring System.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  /**
   * Get alerts with filters
   */
  async getAlerts(filters = {}, options = {}) {
    try {
      const {
        walletAddress,
        type,
        severity,
        status,
        startDate,
        endDate,
      } = filters;

      const {
        page = 1,
        limit = 50,
        sort = '-createdAt',
      } = options;

      const query = {};

      if (walletAddress) {
        query.walletAddress = walletAddress.toLowerCase();
      }
      if (type) {
        query.type = type;
      }
      if (severity) {
        query.severity = severity;
      }
      if (status) {
        query.status = status;
      }
      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) query.createdAt.$gte = new Date(startDate);
        if (endDate) query.createdAt.$lte = new Date(endDate);
      }

      const skip = (page - 1) * limit;

      const [alerts, total] = await Promise.all([
        Alert.find(query)
          .sort(sort)
          .skip(skip)
          .limit(limit)
          .populate('triggerTransaction')
          .exec(),
        Alert.countDocuments(query),
      ]);

      return {
        alerts: alerts.map(a => this.formatAlert(a)),
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error('Error getting alerts:', error);
      throw error;
    }
  }

  /**
   * Get alert statistics
   */
  async getAlertStats(timeRange = 24) {
    try {
      const since = new Date(Date.now() - timeRange * 60 * 60 * 1000);

      const [
        total,
        bySeverity,
        byType,
        byStatus,
      ] = await Promise.all([
        Alert.countDocuments({ createdAt: { $gte: since } }),
        Alert.aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: '$severity', count: { $sum: 1 } } },
        ]),
        Alert.aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: '$type', count: { $sum: 1 } } },
        ]),
        Alert.aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
      ]);

      return {
        total,
        timeRange: `${timeRange} hours`,
        bySeverity: bySeverity.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        byType: byType.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        byStatus: byStatus.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
      };
    } catch (error) {
      logger.error('Error getting alert stats:', error);
      throw error;
    }
  }
}

module.exports = new AlertService();
