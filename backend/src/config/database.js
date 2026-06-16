const mongoose = require('mongoose');
const logger = require('../utils/logger');

/**
 * Database connection configuration
 * Handles MongoDB connection with retry logic
 */
class Database {
  constructor() {
    this.retryCount = 0;
    this.maxRetries = 5;
    this.retryDelay = 5000; // 5 seconds
  }

  /**
   * Connect to MongoDB with retry mechanism
   */
  async connect() {
    const options = {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    };

    try {
      await mongoose.connect(process.env.MONGODB_URI, options);
      
      logger.info('✅ MongoDB connected successfully');
      this.retryCount = 0;

      // Handle connection events
      mongoose.connection.on('error', (err) => {
        logger.error('MongoDB connection error:', err);
      });

      mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected. Attempting to reconnect...');
        this.handleDisconnect();
      });

      mongoose.connection.on('reconnected', () => {
        logger.info('MongoDB reconnected successfully');
      });

    } catch (error) {
      logger.error('MongoDB connection failed:', error.message);
      this.handleDisconnect();
    }
  }

  /**
   * Handle disconnection with retry logic
   */
  async handleDisconnect() {
    if (this.retryCount < this.maxRetries) {
      this.retryCount++;
      logger.info(`Retry attempt ${this.retryCount}/${this.maxRetries} in ${this.retryDelay / 1000}s...`);
      
      setTimeout(() => {
        this.connect();
      }, this.retryDelay);
    } else {
      logger.error('Max retry attempts reached. Exiting application.');
      process.exit(1);
    }
  }

  /**
   * Graceful shutdown
   */
  async disconnect() {
    try {
      await mongoose.connection.close();
      logger.info('MongoDB connection closed');
    } catch (error) {
      logger.error('Error closing MongoDB connection:', error);
    }
  }
}

module.exports = new Database();
