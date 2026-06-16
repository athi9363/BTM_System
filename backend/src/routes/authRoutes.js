/**
 * Authentication Routes
 * Handles user registration, login, token refresh, and account management
 */

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
  authenticate,
  authorize,
  hashPassword,
  comparePassword,
  generateApiKey,
  rateLimit,
} = require('../middleware/auth');
const logger = require('../utils/logger');

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post('/register', rateLimit(5, 60000), async (req, res) => {
  try {
    const { email, password, name } = req.body;

    // Validation
    if (!email || !password || !name) {
      return res.status(400).json({
        success: false,
        error: 'Email, password, and name are required',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters',
      });
    }

    // Check if user exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: 'Email already registered',
      });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const user = await User.create({
      email: email.toLowerCase(),
      password: hashedPassword,
      name,
      role: 'viewer', // Default role
    });

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Store refresh token
    user.refreshTokens.push({
      token: refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    await user.save();

    logger.info(`New user registered: ${email}`);

    res.status(201).json({
      success: true,
      data: {
        user: user.toJSON(),
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({
      success: false,
      error: 'Registration failed',
    });
  }
});

/**
 * POST /api/auth/login
 * Authenticate user and return tokens
 */
router.post('/login', rateLimit(10, 60000), async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required',
      });
    }

    // Find and validate user
    const result = await User.findByCredentials(email, password);
    
    if (result.error) {
      return res.status(401).json({
        success: false,
        error: result.error,
      });
    }

    const { user } = result;

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Store refresh token (keep last 5 sessions)
    user.refreshTokens = user.refreshTokens.slice(-4);
    user.refreshTokens.push({
      token: refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    await user.save();

    logger.info(`User logged in: ${email}`);

    res.json({
      success: true,
      data: {
        user: user.toJSON(),
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'Login failed',
    });
  }
});

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token
 */
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        error: 'Refresh token required',
      });
    }

    // Verify refresh token
    const decoded = verifyToken(refreshToken);
    if (!decoded || decoded.tokenType !== 'refresh') {
      return res.status(401).json({
        success: false,
        error: 'Invalid refresh token',
      });
    }

    // Find user with this refresh token
    const user = await User.findOne({
      _id: decoded.userId,
      'refreshTokens.token': refreshToken,
      isActive: true,
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid refresh token',
      });
    }

    // Generate new access token
    const accessToken = generateAccessToken(user);

    res.json({
      success: true,
      data: {
        accessToken,
      },
    });
  } catch (error) {
    logger.error('Token refresh error:', error);
    res.status(500).json({
      success: false,
      error: 'Token refresh failed',
    });
  }
});

/**
 * POST /api/auth/logout
 * Invalidate refresh token
 */
router.post('/logout', authenticate, async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      // Remove specific refresh token
      await User.updateOne(
        { _id: req.userId },
        { $pull: { refreshTokens: { token: refreshToken } } }
      );
    }

    logger.info(`User logged out: ${req.user.email}`);

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    logger.error('Logout error:', error);
    res.status(500).json({
      success: false,
      error: 'Logout failed',
    });
  }
});

/**
 * POST /api/auth/logout-all
 * Invalidate all refresh tokens (logout from all devices)
 */
router.post('/logout-all', authenticate, async (req, res) => {
  try {
    await User.updateOne(
      { _id: req.userId },
      { $set: { refreshTokens: [] } }
    );

    logger.info(`User logged out from all devices: ${req.user.email}`);

    res.json({
      success: true,
      message: 'Logged out from all devices',
    });
  } catch (error) {
    logger.error('Logout all error:', error);
    res.status(500).json({
      success: false,
      error: 'Logout failed',
    });
  }
});

/**
 * GET /api/auth/me
 * Get current user profile
 */
router.get('/me', authenticate, async (req, res) => {
  res.json({
    success: true,
    data: req.user.toJSON(),
  });
});

/**
 * PUT /api/auth/me
 * Update current user profile
 */
router.put('/me', authenticate, async (req, res) => {
  try {
    const { name, preferences } = req.body;
    const updates = {};

    if (name) updates.name = name;
    if (preferences) updates.preferences = { ...req.user.preferences, ...preferences };

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: updates },
      { new: true }
    );

    res.json({
      success: true,
      data: user.toJSON(),
    });
  } catch (error) {
    logger.error('Profile update error:', error);
    res.status(500).json({
      success: false,
      error: 'Profile update failed',
    });
  }
});

/**
 * PUT /api/auth/password
 * Change password
 */
router.put('/password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'Current and new password required',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'New password must be at least 8 characters',
      });
    }

    // Get user with password
    const user = await User.findById(req.userId);

    // Verify current password
    const isMatch = await comparePassword(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Current password is incorrect',
      });
    }

    // Update password
    user.password = await hashPassword(newPassword);
    user.passwordChangedAt = new Date();
    user.refreshTokens = []; // Invalidate all sessions
    await user.save();

    logger.info(`Password changed for user: ${user.email}`);

    res.json({
      success: true,
      message: 'Password changed successfully. Please log in again.',
    });
  } catch (error) {
    logger.error('Password change error:', error);
    res.status(500).json({
      success: false,
      error: 'Password change failed',
    });
  }
});

/**
 * POST /api/auth/api-key
 * Generate new API key
 */
router.post('/api-key', authenticate, async (req, res) => {
  try {
    const apiKey = generateApiKey();
    
    await User.findByIdAndUpdate(req.userId, { apiKey });

    logger.info(`API key generated for user: ${req.user.email}`);

    res.json({
      success: true,
      data: {
        apiKey,
        message: 'Store this key securely. It will not be shown again.',
      },
    });
  } catch (error) {
    logger.error('API key generation error:', error);
    res.status(500).json({
      success: false,
      error: 'API key generation failed',
    });
  }
});

/**
 * DELETE /api/auth/api-key
 * Revoke API key
 */
router.delete('/api-key', authenticate, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.userId, { $unset: { apiKey: 1 } });

    logger.info(`API key revoked for user: ${req.user.email}`);

    res.json({
      success: true,
      message: 'API key revoked',
    });
  } catch (error) {
    logger.error('API key revocation error:', error);
    res.status(500).json({
      success: false,
      error: 'API key revocation failed',
    });
  }
});

/**
 * GET /api/auth/sessions
 * List active sessions
 */
router.get('/sessions', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    
    const sessions = user.refreshTokens.map((token, index) => ({
      id: index,
      createdAt: token.createdAt,
      expiresAt: token.expiresAt,
      userAgent: token.userAgent,
      ipAddress: token.ipAddress,
      current: token.token === req.body.refreshToken,
    }));

    res.json({
      success: true,
      data: sessions,
    });
  } catch (error) {
    logger.error('Sessions fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch sessions',
    });
  }
});

// ============ Admin Routes ============

/**
 * GET /api/auth/users
 * List all users (admin only)
 */
router.get('/users', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { page = 1, limit = 20, role, isActive } = req.query;
    
    const query = {};
    if (role) query.role = role;
    if (isActive !== undefined) query.isActive = isActive === 'true';

    const users = await User.find(query)
      .select('-password -twoFactorSecret -refreshTokens -apiKey')
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip((page - 1) * limit);

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    logger.error('Users list error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch users',
    });
  }
});

/**
 * PUT /api/auth/users/:id
 * Update user (admin only)
 */
router.put('/users/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { role, isActive, permissions } = req.body;
    const updates = {};

    if (role) updates.role = role;
    if (isActive !== undefined) updates.isActive = isActive;
    if (permissions) updates.permissions = permissions;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    ).select('-password -twoFactorSecret -refreshTokens -apiKey');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
      });
    }

    logger.info(`User updated by admin: ${user.email}`);

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    logger.error('User update error:', error);
    res.status(500).json({
      success: false,
      error: 'User update failed',
    });
  }
});

/**
 * DELETE /api/auth/users/:id
 * Delete user (admin only)
 */
router.delete('/users/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    // Prevent self-deletion
    if (req.params.id === req.userId.toString()) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete your own account',
      });
    }

    const user = await User.findByIdAndDelete(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
      });
    }

    logger.info(`User deleted by admin: ${user.email}`);

    res.json({
      success: true,
      message: 'User deleted',
    });
  } catch (error) {
    logger.error('User deletion error:', error);
    res.status(500).json({
      success: false,
      error: 'User deletion failed',
    });
  }
});

module.exports = router;
