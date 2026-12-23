const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  },
  refreshTokenHash: {
    type: String,
    required: true,
    select: false,
    // No standalone index - covered by compound index with refreshTokenFamily
  },
  refreshTokenFamily: {
    type: String,
    required: true,
  },
  jti: {
    type: String,
    required: true,
  },
  userAgent: { type: String, maxlength: 500 },
  ip: { type: String, maxlength: 45 },
  expiresAt: {
    type: Date,
    required: true,
  },
  revokedAt: { type: Date, default: null },
  revokedReason: {
    type: String,
    enum: ['logout', 'password_change', 'admin_revoke', 'security', 'reuse_detected', 'expired'],
    default: null,
  },
  lastRotatedAt: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now },
}, {
  collection: 'sessions',
});

// Indexes - DECLARED ONCE EACH
// Compound index for atomic rotation lookup (covers hash-only queries via prefix)
sessionSchema.index({ refreshTokenHash: 1, refreshTokenFamily: 1 });
sessionSchema.index({ refreshTokenFamily: 1 });
sessionSchema.index({ user: 1, revokedAt: 1 });
sessionSchema.index({ organization: 1, revokedAt: 1 });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Virtuals
sessionSchema.virtual('isActive').get(function() {
  return !this.revokedAt && this.expiresAt > new Date();
});
sessionSchema.virtual('isExpired').get(function() {
  return this.expiresAt <= new Date();
});
sessionSchema.virtual('id').get(function() { return this._id.toHexString(); });

// Serialization - NEVER expose refreshTokenHash
sessionSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.refreshTokenHash;
  delete obj.__v;
  return obj;
};

sessionSchema.set('toObject', {
  transform: (doc, ret) => {
    delete ret.refreshTokenHash;
    return ret;
  },
});

// Instance methods
sessionSchema.methods.isValid = function() {
  return !this.revokedAt && this.expiresAt > new Date();
};

sessionSchema.methods.revoke = async function(reason = 'logout') {
  this.revokedAt = new Date();
  this.revokedReason = reason;
  return this.save();
};

// Statics - QUERY HELPERS ONLY
sessionSchema.statics.findByRefreshTokenHash = function(hash, familyId) {
  return this.findOne({
    refreshTokenHash: hash,
    refreshTokenFamily: familyId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).populate('user').populate('organization');
};

sessionSchema.statics.findActiveByUser = function(userId) {
  return this.find({
    user: userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
};

/**
 * Revoke all sessions for a user within a specific organization.
 * Requires organization to enforce tenant-scope - service layer must pass
 * the authenticated user's organization to prevent cross-tenant revocation.
 */
sessionSchema.statics.revokeAllUserSessions = async function(userId, organizationId, reason = 'security') {
  if (!organizationId) {
    throw new Error('ORGANIZATION_REQUIRED: Tenant scope required for session revocation');
  }
  return this.updateMany(
    { user: userId, organization: organizationId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
};

module.exports = mongoose.model('Session', sessionSchema);