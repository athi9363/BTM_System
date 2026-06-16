const Transaction = require('../models/Transaction');
const WalletProfile = require('../models/WalletProfile');
const RiskScore = require('../models/RiskScore');
const mlService = require('./mlService');
const logger = require('../utils/logger');

/**
 * Risk Analysis Engine
 * Analyzes wallet behavior and calculates risk scores
 */
class RiskAnalyzer {
  constructor() {
    // Configurable thresholds from environment
    this.thresholds = {
      highVolume: parseFloat(process.env.HIGH_VOLUME_THRESHOLD) || 100,
      frequentTx: parseInt(process.env.FREQUENT_TX_THRESHOLD) || 50,
      smallTx: parseFloat(process.env.SMALL_TX_THRESHOLD) || 0.01,
      newWalletDays: 7, // Consider wallet "new" if < 7 days old
      rapidTxWindow: 3600000, // 1 hour in milliseconds
      rapidTxCount: 10,
    };

    // Risk factor weights (must sum to 1.0)
    this.weights = {
      transactionFrequency: 0.15,
      transactionVolume: 0.25,
      smallTransferPattern: 0.15,
      newWalletLargeTransfer: 0.20,
      flaggedWalletInteraction: 0.25,
    };

    // Hybrid scoring configuration
    this.hybridWeights = {
      mlWeight: parseFloat(process.env.ML_WEIGHT) || 0.6,  // 60% ML
      ruleWeight: parseFloat(process.env.RULE_WEIGHT) || 0.4  // 40% Rules
    };

    // Feature: Enable/disable ML integration
    this.mlEnabled = process.env.ENABLE_ML !== 'false'; // Default: enabled

    // Get flagged wallets from environment
    this.flaggedWallets = new Set(
      (process.env.FLAGGED_WALLETS || '')
        .split(',')
        .map(addr => addr.trim().toLowerCase())
        .filter(addr => addr.length > 0)
    );

    // Pre-attributed entities (Mixers and Exchanges)
    this.knownMixers = new Set([
      '0x90e8006e897a8e8b261298c5eeea7a8be6f059cb', // Tornado Cash 0.1 ETH
      '0x722122df12d4e1563f9d5e37dfc2a6f5eb18080f', // Tornado Cash 1 ETH
      '0x47ce0c6ed5b0eb3d82f21a3634fa3ef400aff3ef', // Tornado Cash 10 ETH
      '0x910cbd523d972eb0a6f4cae4618a836257540236', // Tornado Cash 100 ETH
    ].map(addr => addr.toLowerCase()));

    this.knownExchanges = new Set([
      '0x28c6c06298d514db089934071355e5743bf21d60', // Binance Hot Wallet
      '0xf977814e90da44bfa03b6295a0616a897441acec', // Binance 8
      '0xab5c66755a928de4e621f269402927a3fd33b772', // Coinbase hot wallet
      '0x50382897693e37ab7c3cf34717b1a0f8b8a5a5d2', // Kraken
    ].map(addr => addr.toLowerCase()));
  }

  /**
   * Analyze a wallet and calculate risk score (with ML integration)
   */
  async analyzeWallet(walletAddress) {
    try {
      walletAddress = walletAddress.toLowerCase();
      logger.info(`Analyzing wallet: ${walletAddress}`);

      // Get or create wallet profile
      let profile = await WalletProfile.findOne({ address: walletAddress }).exec();
      
      if (!profile) {
        profile = await this.createWalletProfile(walletAddress);
        if (!profile) {
          throw new Error('Wallet has no transaction history');
        }
      } else {
        // Update profile with latest transactions
        await this.updateWalletProfile(profile);
      }

      // Calculate individual risk factors (rule-based)
      const factors = {
        transactionFrequency: await this.analyzeTransactionFrequency(profile),
        transactionVolume: await this.analyzeTransactionVolume(profile),
        smallTransferPattern: await this.analyzeSmallTransferPattern(walletAddress),
        newWalletLargeTransfer: await this.analyzeNewWalletLargeTransfer(profile),
        flaggedWalletInteraction: await this.analyzeFlaggedWalletInteraction(walletAddress),
      };

      // Analyze DeFi patterns & MEV frontrunning
      const defiAnalysis = await this.analyzeDeFiPatterns(walletAddress);

      // Calculate rule-based weighted risk score
      let ruleBasedScore = this.calculateWeightedScore(factors);

      if (defiAnalysis.score > 0) {
        ruleBasedScore = Math.min(100, ruleBasedScore + defiAnalysis.score);
        factors.flaggedWalletInteraction.indicators.push(...defiAnalysis.indicators);
      }

      // Get hybrid score (ML + Rules) if ML enabled
      let finalScore = ruleBasedScore;
      let level = this.determineRiskLevel(ruleBasedScore);
      let mlData = null;

      if (this.mlEnabled) {
        try {
          const hybridResult = await mlService.getHybridScore(
            profile,
            ruleBasedScore,
            this.hybridWeights
          );
          
          finalScore = hybridResult.hybridScore;
          level = hybridResult.riskLevel;
          mlData = hybridResult;
          
          logger.info(`Hybrid scoring applied for ${walletAddress}:`, {
            ruleScore: ruleBasedScore,
            mlScore: hybridResult.breakdown.mlScore,
            finalScore: finalScore
          });
        } catch (mlError) {
          logger.warn(`ML scoring failed for ${walletAddress}, using rule-based only:`, mlError.message);
          // Fallback to rule-based score
          finalScore = ruleBasedScore;
          level = this.determineRiskLevel(ruleBasedScore);
        }
      }

      // Create risk score record
      const riskScore = new RiskScore({
        walletAddress,
        score: Math.round(finalScore),
        level,
        factors: {
          transactionFrequency: {
            score: factors.transactionFrequency.score,
            weight: this.weights.transactionFrequency,
          },
          transactionVolume: {
            score: factors.transactionVolume.score,
            weight: this.weights.transactionVolume,
          },
          smallTransferPattern: {
            score: factors.smallTransferPattern.score,
            weight: this.weights.smallTransferPattern,
          },
          newWalletLargeTransfer: {
            score: factors.newWalletLargeTransfer.score,
            weight: this.weights.newWalletLargeTransfer,
          },
          flaggedWalletInteraction: {
            score: factors.flaggedWalletInteraction.score,
            weight: this.weights.flaggedWalletInteraction,
          },
        },
        indicators: this.compileIndicators(factors),
        analyzedTransactions: profile.totalTransactions,
        analysisWindow: {
          startDate: profile.firstSeenAt,
          endDate: profile.lastSeenAt,
        },
        chainId: profile.chainId,
        network: profile.network,
      });

      await riskScore.save();

      // Update wallet profile with new risk score
      profile.currentRiskScore = Math.round(finalScore);
      profile.updateRiskLevel();
      await profile.save();

      logger.info(`Risk analysis complete for ${walletAddress}: Score ${Math.round(finalScore)} (${level})`);

      return {
        walletAddress,
        score: Math.round(finalScore),
        level,
        factors,
        profile,
        mlData,  // Include ML data if available
        ruleBasedScore: Math.round(ruleBasedScore),
        scoringMethod: this.mlEnabled && mlData ? 'hybrid' : 'rule-based'
      };
    } catch (error) {
      logger.error(`Error analyzing wallet ${walletAddress}:`, error);
      throw error;
    }
  }

  /**
   * Analyze DeFi exploit and MEV manipulation patterns
   */
  async analyzeDeFiPatterns(walletAddress) {
    const { ethers } = require('ethers');
    const Transaction = require('../models/Transaction');
    const indicators = [];
    let score = 0;

    try {
      // Fetch recent transactions for analysis
      const txs = await Transaction.find({
        $or: [{ from: walletAddress }, { to: walletAddress }]
      })
      .sort({ timestamp: -1 })
      .limit(50)
      .exec();

      let flashloanIndicators = 0;
      let highGasSpikes = 0;

      for (const tx of txs) {
        // 1. MEV/Gas Spike frontrunning check
        const gasPriceGwei = tx.gasPrice ? parseFloat(ethers.formatUnits(tx.gasPrice, 'gwei')) : 0;
        if (gasPriceGwei > 400) {
          highGasSpikes++;
        }

        // 2. Flashloan anomaly check
        if (tx.gasLimit > 1500000 && tx.valueInEther > 100) {
          flashloanIndicators++;
        }
      }

      if (flashloanIndicators >= 2) {
        score = 100;
        indicators.push({
          type: 'defi_exploit_pattern',
          severity: 'high',
          description: `Anomalous flashloan borrow/repay or arbitrage cycles: ${flashloanIndicators} occurrences`,
        });
      } else if (flashloanIndicators >= 1) {
        score = 60;
        indicators.push({
          type: 'defi_exploit_pattern',
          severity: 'medium',
          description: 'Anomalous large contract transaction with extremely high gas limit',
        });
      }

      if (highGasSpikes >= 5) {
        score = Math.max(score, 70);
        indicators.push({
          type: 'mev_frontrunning',
          severity: 'medium',
          description: `Identified potential MEV frontrunning activities with ${highGasSpikes} gas spikes`,
        });
      }

    } catch (error) {
      logger.error('Error analyzing DeFi patterns:', error.message);
    }

    return { score, indicators };
  }

  /**
   * Create wallet profile from transactions
   */
  async createWalletProfile(walletAddress) {
    try {
      const transactions = await Transaction.find({
        $or: [{ from: walletAddress }, { to: walletAddress }],
      })
        .sort({ timestamp: 1 })
        .exec();

      if (transactions.length === 0) {
        return null;
      }

      const firstTx = transactions[0];
      const profile = new WalletProfile({
        address: walletAddress,
        firstSeenAt: firstTx.timestamp,
        lastSeenAt: firstTx.timestamp,
        chainId: firstTx.chainId,
        network: firstTx.network,
      });

      // Process all transactions
      for (const tx of transactions) {
        const isSender = tx.from === walletAddress;
        profile.updateActivity(tx, isSender);
      }

      // Check if it's a contract
      const contractCheck = await Transaction.findOne({
        contractAddress: walletAddress,
      }).exec();
      
      if (contractCheck) {
        profile.isContract = true;
        profile.labels.push('contract');
      }

      // Pre-attributed mixers and exchanges checking
      if (this.knownMixers.has(walletAddress)) {
        if (!profile.labels.includes('mixer')) profile.labels.push('mixer');
        profile.isFlagged = true;
      }
      if (this.knownExchanges.has(walletAddress)) {
        if (!profile.labels.includes('exchange')) profile.labels.push('exchange');
      }

      // Check interactions of profile addresses
      const interactions = await Transaction.find({
        $or: [{ from: walletAddress }, { to: walletAddress }]
      }).select('from to').lean().exec();

      let interactsWithMixer = false;
      let interactsWithExchange = false;

      for (const tx of interactions) {
        const counterparty = tx.from === walletAddress ? tx.to : tx.from;
        if (counterparty) {
          if (this.knownMixers.has(counterparty)) interactsWithMixer = true;
          if (this.knownExchanges.has(counterparty)) interactsWithExchange = true;
        }
      }

      if (interactsWithMixer) {
        if (!profile.labels.includes('mixer')) profile.labels.push('mixer');
        profile.hasInteractedWithFlaggedWallet = true;
        profile.flaggedWalletInteractions += 1;
      }
      if (interactsWithExchange) {
        if (!profile.labels.includes('exchange')) profile.labels.push('exchange');
      }

      // Add labels
      if (profile.totalVolume > this.thresholds.highVolume) {
        if (!profile.labels.includes('whale')) profile.labels.push('whale');
      }

      const ageInDays = (new Date() - profile.firstSeenAt) / (1000 * 60 * 60 * 24);
      if (ageInDays < this.thresholds.newWalletDays) {
        profile.labels.push('new');
      }

      await profile.save();
      logger.info(`Created profile for wallet ${walletAddress}`);

      return profile;
    } catch (error) {
      logger.error(`Error creating wallet profile for ${walletAddress}:`, error);
      throw error;
    }
  }

  /**
   * Update existing wallet profile
   */
  async updateWalletProfile(profile) {
    try {
      // Get transactions since last update
      const newTransactions = await Transaction.find({
        $or: [{ from: profile.address }, { to: profile.address }],
        timestamp: { $gt: profile.lastSeenAt },
      })
        .sort({ timestamp: 1 })
        .exec();

      // Update Mixer/Exchange interactions checking
      const walletAddress = profile.address;
      let interactsWithMixer = false;
      let interactsWithExchange = false;

      for (const tx of newTransactions) {
        const isSender = tx.from === walletAddress;
        profile.updateActivity(tx, isSender);

        const counterparty = isSender ? tx.to : tx.from;
        if (counterparty) {
          if (this.knownMixers.has(counterparty)) interactsWithMixer = true;
          if (this.knownExchanges.has(counterparty)) interactsWithExchange = true;
        }
      }

      if (interactsWithMixer) {
        if (!profile.labels.includes('mixer')) profile.labels.push('mixer');
        profile.hasInteractedWithFlaggedWallet = true;
        profile.flaggedWalletInteractions += 1;
      }
      if (interactsWithExchange) {
        if (!profile.labels.includes('exchange')) profile.labels.push('exchange');
      }

      if (newTransactions.length > 0) {
        await profile.save();
        logger.debug(`Updated profile for wallet ${profile.address} with ${newTransactions.length} new transactions`);
      }

      return profile;
    } catch (error) {
      logger.error(`Error updating wallet profile:`, error);
      throw error;
    }
  }

  /**
   * Analyze transaction frequency
   */
  async analyzeTransactionFrequency(profile) {
    const indicators = [];
    let score = 0;

    // Calculate transactions per day
    const ageInDays = Math.max(
      1,
      (profile.lastSeenAt - profile.firstSeenAt) / (1000 * 60 * 60 * 24)
    );
    const txPerDay = profile.totalTransactions / ageInDays;

    if (txPerDay > 100) {
      score = 100;
      indicators.push({
        type: 'high_frequency',
        severity: 'high',
        description: `Extremely high activity: ${txPerDay.toFixed(1)} tx/day`,
      });
    } else if (txPerDay > 50) {
      score = 75;
      indicators.push({
        type: 'high_frequency',
        severity: 'medium',
        description: `High activity: ${txPerDay.toFixed(1)} tx/day`,
      });
    } else if (txPerDay > 20) {
      score = 50;
      indicators.push({
        type: 'high_frequency',
        severity: 'low',
        description: `Moderate activity: ${txPerDay.toFixed(1)} tx/day`,
      });
    } else {
      score = Math.min(100, txPerDay * 2);
    }

    // Check for rapid transactions (many tx in short time)
    const recentTx = await Transaction.find({
      $or: [{ from: profile.address }, { to: profile.address }],
      timestamp: { $gte: new Date(Date.now() - this.thresholds.rapidTxWindow) },
    }).countDocuments();

    if (recentTx >= this.thresholds.rapidTxCount) {
      score = Math.min(100, score + 30);
      indicators.push({
        type: 'high_frequency',
        severity: 'high',
        description: `${recentTx} transactions in last hour`,
      });
    }

    return { score, indicators, metrics: { txPerDay, recentTx } };
  }

  /**
   * Analyze transaction volume
   */
  async analyzeTransactionVolume(profile) {
    const indicators = [];
    let score = 0;

    const totalVolume = profile.totalVolume;

    if (totalVolume > 10000) {
      score = 100;
      indicators.push({
        type: 'high_volume',
        severity: 'high',
        description: `Extremely high volume: ${totalVolume.toFixed(2)} ETH`,
      });
    } else if (totalVolume > 1000) {
      score = 80;
      indicators.push({
        type: 'high_volume',
        severity: 'medium',
        description: `High volume: ${totalVolume.toFixed(2)} ETH`,
      });
    } else if (totalVolume > 100) {
      score = 50;
      indicators.push({
        type: 'high_volume',
        severity: 'low',
        description: `Moderate volume: ${totalVolume.toFixed(2)} ETH`,
      });
    } else {
      score = Math.min(100, totalVolume);
    }

    // Check for sudden large transaction
    if (profile.largestTransaction > totalVolume * 0.5 && totalVolume > 10) {
      score = Math.min(100, score + 20);
      indicators.push({
        type: 'unusual_pattern',
        severity: 'medium',
        description: `Single transaction represents ${((profile.largestTransaction / totalVolume) * 100).toFixed(1)}% of total volume`,
      });
    }

    return { score, indicators, metrics: { totalVolume, largestTx: profile.largestTransaction } };
  }

  /**
   * Analyze small transfer patterns (possible mixing/layering)
   */
  async analyzeSmallTransferPattern(walletAddress) {
    const indicators = [];
    let score = 0;

    // Count small transactions
    const smallTxCount = await Transaction.find({
      from: walletAddress,
      valueInEther: { $lt: this.thresholds.smallTx, $gt: 0 },
    }).countDocuments();

    const totalTxCount = await Transaction.find({
      $or: [{ from: walletAddress }, { to: walletAddress }],
    }).countDocuments();

    if (totalTxCount === 0) {
      return { score: 0, indicators, metrics: { smallTxCount, smallTxRatio: 0 } };
    }

    const smallTxRatio = smallTxCount / totalTxCount;

    if (smallTxRatio > 0.7 && smallTxCount > 20) {
      score = 100;
      indicators.push({
        type: 'rapid_small_transfers',
        severity: 'high',
        description: `${(smallTxRatio * 100).toFixed(1)}% of transactions are small (< ${this.thresholds.smallTx} ETH)`,
      });
    } else if (smallTxRatio > 0.5 && smallTxCount > 10) {
      score = 70;
      indicators.push({
        type: 'rapid_small_transfers',
        severity: 'medium',
        description: `${(smallTxRatio * 100).toFixed(1)}% of transactions are small`,
      });
    } else if (smallTxRatio > 0.3) {
      score = 40;
    } else {
      score = Math.min(100, smallTxRatio * 100);
    }

    return { score, indicators, metrics: { smallTxCount, smallTxRatio } };
  }

  /**
   * Analyze new wallet with large transfers (possible money laundering)
   */
  async analyzeNewWalletLargeTransfer(profile) {
    const indicators = [];
    let score = 0;

    const ageInDays = (new Date() - profile.firstSeenAt) / (1000 * 60 * 60 * 24);
    
    // Only apply this check for new wallets
    if (ageInDays > this.thresholds.newWalletDays) {
      return { score: 0, indicators, metrics: { ageInDays, isNew: false } };
    }

    // Check if wallet received large amount shortly after creation
    if (profile.totalVolumeReceived > 50 && ageInDays < 1) {
      score = 100;
      indicators.push({
        type: 'new_wallet_activity',
        severity: 'high',
        description: `New wallet (${ageInDays.toFixed(1)} days) received ${profile.totalVolumeReceived.toFixed(2)} ETH`,
      });
    } else if (profile.totalVolumeReceived > 10 && ageInDays < 3) {
      score = 70;
      indicators.push({
        type: 'new_wallet_activity',
        severity: 'medium',
        description: `New wallet received significant amount: ${profile.totalVolumeReceived.toFixed(2)} ETH`,
      });
    } else if (profile.totalVolume > 5) {
      score = 40;
      indicators.push({
        type: 'new_wallet_activity',
        severity: 'low',
        description: `New wallet with notable activity`,
      });
    }

    return { score, indicators, metrics: { ageInDays, isNew: true } };
  }

  /**
   * Analyze interactions with flagged wallets
   */
  async analyzeFlaggedWalletInteraction(walletAddress) {
    const indicators = [];
    let score = 0;

    if (this.flaggedWallets.size === 0) {
      return { score: 0, indicators, metrics: { flaggedInteractions: 0 } };
    }

    // Find transactions with flagged wallets
    const flaggedTxCount = await Transaction.find({
      $or: [
        { from: walletAddress, to: { $in: Array.from(this.flaggedWallets) } },
        { to: walletAddress, from: { $in: Array.from(this.flaggedWallets) } },
      ],
    }).countDocuments();

    if (flaggedTxCount > 10) {
      score = 100;
      indicators.push({
        type: 'flagged_interaction',
        severity: 'high',
        description: `${flaggedTxCount} interactions with flagged wallets`,
      });
    } else if (flaggedTxCount > 5) {
      score = 80;
      indicators.push({
        type: 'flagged_interaction',
        severity: 'high',
        description: `${flaggedTxCount} interactions with flagged wallets`,
      });
    } else if (flaggedTxCount > 0) {
      score = 50;
      indicators.push({
        type: 'flagged_interaction',
        severity: 'medium',
        description: `${flaggedTxCount} interactions with flagged wallets`,
      });
    }

    return { score, indicators, metrics: { flaggedInteractions: flaggedTxCount } };
  }

  /**
   * Calculate weighted risk score
   */
  calculateWeightedScore(factors) {
    let totalScore = 0;

    for (const [key, weight] of Object.entries(this.weights)) {
      totalScore += factors[key].score * weight;
    }

    return Math.min(100, Math.max(0, totalScore));
  }

  /**
   * Determine risk level from score
   */
  determineRiskLevel(score) {
    if (score >= 70) return 'critical';
    if (score >= 50) return 'high';
    if (score >= 30) return 'medium';
    return 'low';
  }

  /**
   * Compile all indicators from factors
   */
  compileIndicators(factors) {
    const indicators = [];

    for (const factor of Object.values(factors)) {
      if (factor.indicators && factor.indicators.length > 0) {
        indicators.push(...factor.indicators);
      }
    }

    return indicators;
  }

  /**
   * Batch analyze unanalyzed transactions
   */
  async analyzeUnanalyzedTransactions(limit = 100) {
    try {
      // Get unique wallet addresses from unanalyzed transactions
      const unanalyzedTxs = await Transaction.find({ analyzed: false })
        .limit(limit)
        .exec();

      const walletAddresses = new Set();
      
      for (const tx of unanalyzedTxs) {
        walletAddresses.add(tx.from);
        if (tx.to) walletAddresses.add(tx.to);
      }

      logger.info(`Analyzing ${walletAddresses.size} unique wallets from ${unanalyzedTxs.length} transactions`);

      const results = [];
      for (const address of walletAddresses) {
        try {
          const result = await this.analyzeWallet(address);
          results.push(result);
        } catch (error) {
          logger.error(`Failed to analyze wallet ${address}:`, error.message);
        }
      }

      // Mark transactions as analyzed
      await Transaction.updateMany(
        { hash: { $in: unanalyzedTxs.map(tx => tx.hash) } },
        { analyzed: true, analyzedAt: new Date() }
      );

      logger.info(`✅ Analyzed ${results.length} wallets`);

      return results;
    } catch (error) {
      logger.error('Error in batch analysis:', error);
      throw error;
    }
  }
}

module.exports = new RiskAnalyzer();
