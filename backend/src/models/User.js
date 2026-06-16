/**
 * User Model
 * Stores user accounts with authentication and RBAC
 */

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    
    // Role-based access control
    role: {
      type: String,
      enum: ['admin', 'analyst', 'viewer', 'api'],
      default: 'viewer',
      index: true,
    },
    
    // Granular permissions
    permissions: [{
      type: String,
      enum: [
        'view_transactions',
        'view_alerts',
        'manage_alerts',
        'view_wallets',
        'manage_wallets',
        'view_analytics',
        'export_data',
        'manage_users',
        'manage_settings',
        'api_access',
      ],
    }],
    
    // API key for service access
    apiKey: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    
    // Account status
    isActive: {
      type: Boolean,
      default: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    
    // Security
    lastLogin: {
      type: Date,
    },
    loginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
    },
    passwordChangedAt: {
      type: Date,
    },
    
    // Refresh tokens (for token rotation)
    refreshTokens: [{
      token: String,
      createdAt: {
        type: Date,
        default: Date.now,
      },
      expiresAt: Date,
      userAgent: String,
      ipAddress: String,
    }],
    
    // Two-factor authentication
    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },
    twoFactorSecret: {
      type: String,
    },
    
    // Preferences
    preferences: {
      timezone: {
        type: String,
        default: 'UTC',
      },
      emailNotifications: {
        type: Boolean,
        default: true,
      },
      alertThreshold: {
        type: String,
        enum: ['all', 'high', 'critical'],
        default: 'high',
      },
      theme: {
        type: String,
        enum: ['light', 'dark', 'auto'],
        default: 'auto',
      },
    },
    
    // Watched wallets
    watchedWallets: [{
      address: {
        type: String,
        lowercase: true,
      },
      label: String,
      chainId: Number,
      addedAt: {
        type: Date,
        default: Date.now,
      },
    }],
  },
  {
    timestamps: true,
  }
);

// Index for login attempts lockout
userSchema.index({ email: 1, lockUntil: 1 });

// Virtual for account locked status
userSchema.virtual('isLocked').get(function() {
  return !!(this.lockUntil && this.lockUntil > Date.now());
});

// Default permissions by role
userSchema.statics.getDefaultPermissions = function(role) {
  const permissionMap = {
    admin: [
      'view_transactions',
      'view_alerts',
      'manage_alerts',
      'view_wallets',
      'manage_wallets',
      'view_analytics',
      'export_data',
      'manage_users',
      'manage_settings',
      'api_access',
    ],
    analyst: [
      'view_transactions',
      'view_alerts',
      'manage_alerts',
      'view_wallets',
      'manage_wallets',
      'view_analytics',
      'export_data',
    ],
    viewer: [
      'view_transactions',
      'view_alerts',
      'view_wallets',
      'view_analytics',
    ],
    api: [
      'view_transactions',
      'view_alerts',
      'view_wallets',
      'api_access',
    ],
  };
  return permissionMap[role] || permissionMap.viewer;
};

// Pre-save: set default permissions if not set
userSchema.pre('save', function(next) {
  if (this.isModified('role') || this.isNew) {
    if (!this.permissions || this.permissions.length === 0) {
      this.permissions = this.constructor.getDefaultPermissions(this.role);
    }
  }
  next();
});

// Method to check permission
userSchema.methods.hasPermission = function(permission) {
  if (this.role === 'admin') return true;
  return this.permissions.includes(permission);
};

// Method to increment login attempts
userSchema.methods.incrementLoginAttempts = async function() {
  // Reset if lock has expired
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return await this.updateOne({
      $set: { loginAttempts: 1 },
      $unset: { lockUntil: 1 },
    });
  }

  const updates = { $inc: { loginAttempts: 1 } };
  
  // Lock after 5 failed attempts for 15 minutes
  if (this.loginAttempts + 1 >= 5) {
    updates.$set = { lockUntil: Date.now() + 15 * 60 * 1000 };
  }

  return await this.updateOne(updates);
};

// Method to reset login attempts
userSchema.methods.resetLoginAttempts = async function() {
  return await this.updateOne({
    $set: { loginAttempts: 0, lastLogin: new Date() },
    $unset: { lockUntil: 1 },
  });
};

// Static method to find by credentials
userSchema.statics.findByCredentials = async function(email, password) {
  const bcrypt = require('bcryptjs');
  
  const user = await this.findOne({ email: email.toLowerCase() });
  if (!user) {
    return { error: 'Invalid email or password' };
  }

  if (user.isLocked) {
    const remainingTime = Math.ceil((user.lockUntil - Date.now()) / 60000);
    return { error: `Account locked. Try again in ${remainingTime} minutes.` };
  }

  if (!user.isActive) {
    return { error: 'Account is deactivated' };
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    await user.incrementLoginAttempts();
    return { error: 'Invalid email or password' };
  }

  await user.resetLoginAttempts();
  return { user };
};

// Remove sensitive data when converting to JSON
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  delete user.twoFactorSecret;
  delete user.refreshTokens;
  delete user.apiKey;
  return user;
};

// Clean up expired refresh tokens
userSchema.methods.cleanupRefreshTokens = async function() {
  this.refreshTokens = this.refreshTokens.filter(
    token => token.expiresAt > new Date()
  );
  await this.save();
};

module.exports = mongoose.model('User', userSchema);
