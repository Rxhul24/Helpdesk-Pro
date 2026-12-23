const mongoose = require('mongoose');

const ROLES = ['organization_admin', 'manager', 'agent', 'customer'];

const userSchema = new mongoose.Schema({
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    maxlength: 255,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  firstName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50,
  },
  lastName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50,
  },
  role: {
    type: String,
    enum: ROLES,
    required: true,
    default: 'customer',
    index: true,
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'invited', 'suspended'],
    default: 'invited',
    index: true,
  },
  emailVerified: { type: Boolean, default: false },
  emailVerifiedAt: { type: Date },
  lastLoginAt: { type: Date },
  lastLoginIp: { type: String },
  passwordChangedAt: { type: Date },
  failedLoginAttempts: { type: Number, default: 0, min: 0, max: 10 },
  lockedUntil: { type: Date },
  avatarUrl: { type: String, maxlength: 500 },
  timezone: { type: String, default: 'UTC' },
  locale: { type: String, default: 'en-US' },
  metadata: {
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
}, {
  timestamps: true,
  collection: 'users',
});

// Indexes - DECLARED ONCE EACH
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ organization: 1, role: 1 });
userSchema.index({ organization: 1, status: 1 });
userSchema.index({ emailVerified: 1 });
userSchema.index({ 'metadata.createdBy': 1 });

// Virtuals
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});
userSchema.virtual('id').get(function() { return this._id.toHexString(); });

// Serialization - NEVER expose passwordHash
userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.__v;
  return obj;
};

userSchema.set('toObject', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    return ret;
  }
});

// Instance methods
userSchema.methods.hasRole = function(...roles) {
  return roles.includes(this.role);
};

userSchema.methods.isOrganizationAdmin = function() {
  return this.role === 'organization_admin';
};

userSchema.methods.canAccessOrganization = function(orgId) {
  return this.organization.toString() === orgId.toString();
};

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;