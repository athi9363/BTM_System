const { spawn } = require('child_process');
const path = require('path');
const logger = require('../utils/logger');

/**
 * Machine Learning Service
 * Integrates Python-based ML model for wallet risk prediction
 * 
 * This service acts as a bridge between Node.js backend and Python ML models,
 * enabling real-time risk scoring using trained classifiers.
 */
class MLService {
  constructor() {
    // Path configuration
    this.mlDir = path.join(__dirname, '../../ml');
    this.predictScript = path.join(this.mlDir, 'predict.py');
    this.modelPath = path.join(this.mlDir, 'risk_model.pkl');
    
    // Python executable (modify if using virtual environment)
    this.pythonCmd = process.env.PYTHON_PATH || 'python';
    
    // Performance tracking
    this.metrics = {
      totalPredictions: 0,
      successfulPredictions: 0,
      failedPredictions: 0,
      avgResponseTime: 0,
      lastPredictionTime: null
    };
    
    // Model availability flag
    this.isModelAvailable = false;
    
    // Initialize
    this.checkModelAvailability();
  }

  /**
   * Check if ML model files exist
   */
  checkModelAvailability() {
    const fs = require('fs');
    
    try {
      this.isModelAvailable = fs.existsSync(this.modelPath);
      
      if (this.isModelAvailable) {
        logger.info('✅ ML model is available and ready');
      } else {
        logger.warn(`⚠️  ML model not found at ${this.modelPath}`);
        logger.warn('   Run: cd backend/ml && python train.py');
      }
    } catch (error) {
      logger.error('Error checking model availability:', error.message);
      this.isModelAvailable = false;
    }
  }

  /**
   * Extract features from wallet profile for ML prediction
   * 
   * @param {Object} walletProfile - Wallet profile from database
   * @returns {Object} Feature vector for ML model
   */
  async extractFeatures(walletProfile) {
    try {
      // Calculate age in days
      const ageInDays = walletProfile.firstSeenAt 
        ? Math.floor((Date.now() - new Date(walletProfile.firstSeenAt).getTime()) / (1000 * 60 * 60 * 24))
        : 0;

      // Dynamically query database for large and small transaction counts
      const Transaction = require('../models/Transaction');
      const largeThreshold = parseFloat(process.env.LARGE_TRANSFER_THRESHOLD) || 10;
      const smallThreshold = parseFloat(process.env.SMALL_TX_THRESHOLD) || 0.01;

      const [largeTxCount, smallTxCount] = await Promise.all([
        Transaction.countDocuments({
          $or: [{ from: walletProfile.address }, { to: walletProfile.address }],
          valueInEther: { $gte: largeThreshold }
        }),
        Transaction.countDocuments({
          $or: [{ from: walletProfile.address }, { to: walletProfile.address }],
          valueInEther: { $gt: 0, $lt: smallThreshold }
        })
      ]);

      const total = walletProfile.totalTransactions || 0;
      const smallRatio = total > 0 ? Math.min(1, smallTxCount / total) : 0;

      // Extract and format features
      const features = {
        tx_count: total,
        total_sent: walletProfile.totalVolumeSent || 0,
        total_received: walletProfile.totalVolumeReceived || 0,
        avg_tx: walletProfile.averageTransactionValue || 0,
        large_tx: largeTxCount,
        small_ratio: smallRatio,
        age: ageInDays,
        flagged: (walletProfile.isFlagged || walletProfile.hasInteractedWithFlaggedWallet) ? 1 : 0
      };

      // Validate features
      Object.keys(features).forEach(key => {
        if (typeof features[key] !== 'number' || isNaN(features[key])) {
          features[key] = 0;
        }
      });

      return features;
    } catch (error) {
      logger.error('Feature extraction error:', error.message);
      throw new Error('Failed to extract wallet features');
    }
  }

  /**
   * Calculate ratio of small transactions
   * 
   * @param {Object} walletProfile - Wallet profile
   * @returns {number} Ratio between 0 and 1
   */
  calculateSmallRatio(walletProfile) {
    const total = walletProfile.totalTransactions || 0;
    if (total === 0) return 0;

    const small = walletProfile.smallTransactions || 0;
    return Math.min(1, small / total);
  }

  /**
   * Call Python prediction script
   * 
   * @param {Object} features - Feature dictionary
   * @returns {Promise<Object>} Prediction result
   */
  async callPythonPredictor(features) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      // Spawn Python process
      const pythonProcess = spawn(this.pythonCmd, [
        this.predictScript,
        JSON.stringify(features)
      ]);

      let outputData = '';
      let errorData = '';

      // Capture stdout
      pythonProcess.stdout.on('data', (data) => {
        outputData += data.toString();
      });

      // Capture stderr
      pythonProcess.stderr.on('data', (data) => {
        errorData += data.toString();
      });

      // Handle process completion
      pythonProcess.on('close', (code) => {
        const duration = Date.now() - startTime;
        
        if (code !== 0) {
          logger.error('Python prediction error:', {
            code,
            stderr: errorData,
            features
          });
          reject(new Error(`Python process exited with code ${code}: ${errorData}`));
          return;
        }

        try {
          // Parse JSON output
          const result = JSON.parse(outputData.trim());
          
          // Update metrics
          this.updateMetrics(true, duration);
          
          resolve(result);
        } catch (parseError) {
          logger.error('Failed to parse Python output:', {
            output: outputData,
            error: parseError.message
          });
          reject(new Error('Invalid JSON response from Python predictor'));
        }
      });

      // Handle process errors
      pythonProcess.on('error', (error) => {
        logger.error('Failed to start Python process:', error.message);
        reject(new Error(`Python process error: ${error.message}`));
      });

      // Timeout after 5 seconds
      setTimeout(() => {
        pythonProcess.kill();
        reject(new Error('Python prediction timeout (5s)'));
      }, 5000);
    });
  }

  /**
   * Get ML-based risk score for a wallet
   * 
   * @param {Object} walletProfile - Wallet profile from database
   * @returns {Promise<number>} Risk score (0-100)
   */
  async getMLRiskScore(walletProfile) {
    try {
      // Check model availability
      if (!this.isModelAvailable) {
        logger.warn('ML model not available, returning default score');
        return 50; // Neutral score when model unavailable
      }

      // Extract features
      const features = await this.extractFeatures(walletProfile);
      
      logger.debug('ML prediction features:', features);

      // Get prediction
      const prediction = await this.callPythonPredictor(features);
      
      // Convert probability to 0-100 score
      const mlScore = Math.round(prediction.risk_probability * 100);

      logger.info('ML prediction result:', {
        walletAddress: walletProfile.address,
        mlScore,
        confidence: prediction.confidence,
        prediction: prediction.prediction
      });

      return mlScore;
      
    } catch (error) {
      logger.error('ML risk score calculation failed:', {
        walletAddress: walletProfile.address,
        error: error.message
      });
      
      // Update failure metrics
      this.updateMetrics(false, 0);
      
      // Return neutral score on error
      return 50;
    }
  }

  /**
   * Get hybrid risk score combining ML and rule-based approaches
   * 
   * @param {Object} walletProfile - Wallet profile
   * @param {number} ruleBasedScore - Score from rule-based system (0-100)
   * @param {Object} options - Weighting options
   * @returns {Promise<Object>} Hybrid score with breakdown
   */
  async getHybridScore(walletProfile, ruleBasedScore, options = {}) {
    try {
      // Default weights: 60% ML, 40% Rules
      const mlWeight = options.mlWeight || 0.6;
      const ruleWeight = options.ruleWeight || 0.4;

      // Validate weights
      if (Math.abs(mlWeight + ruleWeight - 1.0) > 0.01) {
        throw new Error('Weights must sum to 1.0');
      }

      // Get ML score
      const mlScore = await this.getMLRiskScore(walletProfile);

      // Calculate weighted hybrid score
      const hybridScore = Math.round(
        (mlScore * mlWeight) + (ruleBasedScore * ruleWeight)
      );

      // Determine risk level
      const riskLevel = this.determineRiskLevel(hybridScore);

      return {
        hybridScore,
        riskLevel,
        breakdown: {
          mlScore,
          mlWeight,
          ruleBasedScore,
          ruleWeight
        },
        metadata: {
          modelAvailable: this.isModelAvailable,
          timestamp: new Date().toISOString()
        }
      };
      
    } catch (error) {
      logger.error('Hybrid score calculation failed:', {
        walletAddress: walletProfile.address,
        error: error.message
      });
      
      // Fallback to rule-based score only
      return {
        hybridScore: ruleBasedScore,
        riskLevel: this.determineRiskLevel(ruleBasedScore),
        breakdown: {
          mlScore: null,
          mlWeight: 0,
          ruleBasedScore,
          ruleWeight: 1.0
        },
        metadata: {
          modelAvailable: false,
          fallbackMode: true,
          timestamp: new Date().toISOString()
        }
      };
    }
  }

  /**
   * Determine risk level from numeric score
   * 
   * @param {number} score - Risk score (0-100)
   * @returns {string} Risk level
   */
  determineRiskLevel(score) {
    if (score >= 75) return 'critical';
    if (score >= 50) return 'high';
    if (score >= 25) return 'medium';
    return 'low';
  }

  /**
   * Update performance metrics
   * 
   * @param {boolean} success - Whether prediction succeeded
   * @param {number} duration - Prediction duration in ms
   */
  updateMetrics(success, duration) {
    this.metrics.totalPredictions++;
    this.metrics.lastPredictionTime = new Date();
    
    if (success) {
      this.metrics.successfulPredictions++;
      
      // Update moving average response time
      const alpha = 0.1; // Smoothing factor
      this.metrics.avgResponseTime = 
        (this.metrics.avgResponseTime * (1 - alpha)) + (duration * alpha);
    } else {
      this.metrics.failedPredictions++;
    }
  }

  /**
   * Get service metrics
   * 
   * @returns {Object} Service metrics
   */
  getMetrics() {
    const successRate = this.metrics.totalPredictions > 0
      ? (this.metrics.successfulPredictions / this.metrics.totalPredictions * 100).toFixed(2)
      : 0;

    return {
      ...this.metrics,
      successRate: `${successRate}%`,
      avgResponseTime: `${this.metrics.avgResponseTime.toFixed(2)}ms`,
      isModelAvailable: this.isModelAvailable
    };
  }

  /**
   * Health check for ML service
   * 
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    try {
      const testFeatures = {
        tx_count: 10,
        total_sent: 100,
        total_received: 95,
        avg_tx: 10,
        large_tx: 0,
        small_ratio: 0.2,
        age: 30,
        flagged: 0
      };

      if (!this.isModelAvailable) {
        return {
          status: 'degraded',
          modelAvailable: false,
          message: 'ML model not found. Using fallback mode.'
        };
      }

      const startTime = Date.now();
      const result = await this.callPythonPredictor(testFeatures);
      const duration = Date.now() - startTime;

      return {
        status: 'healthy',
        modelAvailable: true,
        responseTime: `${duration}ms`,
        testPrediction: result.risk_probability
      };
      
    } catch (error) {
      return {
        status: 'unhealthy',
        modelAvailable: this.isModelAvailable,
        error: error.message
      };
    }
  }
}

// Export singleton instance
module.exports = new MLService();
