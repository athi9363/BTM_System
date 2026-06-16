const rateLimit = require('express-rate-limit');
const logger = require('../utils/logger');

/**
 * Rate limiting configuration
 */
const createRateLimiter = (options = {}) => {
  const defaults = {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 10000, // Development: Very high limit
    message: {
      success: false,
      error: 'Too many requests, please try again later',
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn(`Rate limit exceeded for IP: ${req.ip}`);
      res.status(429).json({
        success: false,
        error: 'Too many requests, please try again later',
      });
    },
  };

  return rateLimit({ ...defaults, ...options });
};

// Different rate limiters for different endpoints - Development mode (high limits)
const apiLimiter = createRateLimiter({
  max: 10000, // Development: Very high limit
});

const strictLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 1000, // Development: Very high limit
});

const searchLimiter = createRateLimiter({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 2000, // Development: Very high limit
});

module.exports = {
  apiLimiter,
  strictLimiter,
  searchLimiter,
};
