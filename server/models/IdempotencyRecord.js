const mongoose = require('mongoose');
const crypto = require('crypto');
const { encrypt } = require('../utils/encryption');

const MAX_RETRIES = 3;
const LEASE_DURATION_MS = 30000;
const RETENTION_HOURS = 24;

const idempotencySchema = new mongoose.Schema({
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  idempotencyKey: {
    type: String,
    required: true,
    maxlength: 256,
  },
  method: {
    type: String,
    enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    required: true,
  },
  path: {
    type: String,
    required: true,
    maxlength: 500,
  },
  requestFingerprint: {
    type: String,
    required: true,
    maxlength: 512,
  },
  // Encrypted response - encrypted by service layer, only stored when completed
  encryptedResponse: {
    body: { type: String },
    iv: { type: String },
    authTag: { type: String },
    algorithm: { type: String, default: 'aes-256-gcm' },
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed'],
    default: 'pending',
  },
  lockedAt: { type: Date, default: null },
  lockedBy: { type: String, maxlength: 100 },
  fencingToken: { type: String },
  fencingExpiresAt: { type: Date },
  error: {
    message: { type: String },
    code: { type: String },
  },
  retryCount: { type: Number, default: 0 },
  startedAt: { type: Date, default: Date.now },
  completedAt: { type: Date },
  expiresAt: {
    type: Date,
    required: true,
  },
}, {
  timestamps: true,
  collection: 'idempotency_records',
});

idempotencySchema.index(
  { organization: 1, user: 1, idempotencyKey: 1, method: 1, path: 1 },
  { unique: true }
);

idempotencySchema.index({ status: 1 });
idempotencySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

idempotencySchema.virtual('isPending').get(function() {
  return this.status === 'pending' && !this.lockedAt;
});
idempotencySchema.virtual('isCompleted').get(function() {
  return this.status === 'completed';
});
idempotencySchema.virtual('isExpired').get(function() {
  return this.expiresAt <= new Date();
});
idempotencySchema.virtual('id').get(function() { return this._id.toHexString(); });

idempotencySchema.statics.reserve = async function(params) {
  const { organization, user, idempotencyKey, method, path, requestFingerprint, userId } = params;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RETENTION_HOURS * 60 * 60 * 1000);
  const newFencingToken = crypto.randomUUID();

  try {
    const record = await this.create({
      organization,
      user,
      idempotencyKey,
      method,
      path,
      requestFingerprint,
      status: 'pending',
      expiresAt,
      lockedAt: now,
      lockedBy: `${userId}-${Date.now()}`,
      fencingToken: newFencingToken,
      fencingExpiresAt: new Date(now.getTime() + LEASE_DURATION_MS),
      retryCount: 0,
    });

    return { record, isNew: true };
  } catch (error) {
    if (error.code === 11000) {
      const existing = await this.findOne({
        organization,
        user,
        idempotencyKey,
        method,
        path,
      });

      if (!existing) {
        throw new Error('CONCURRENT_REQUEST: Race condition during reservation');
      }

      if (existing.requestFingerprint !== requestFingerprint) {
        throw new Error('IDEMPOTENCY_CONFLICT: Same key with different request payload');
      }

      if (existing.expiresAt <= new Date()) {
        throw new Error('IDEMPOTENCY_EXPIRED: Record has expired');
      }

      if (existing.status === 'completed') {
        if (existing.requestFingerprint !== requestFingerprint) {
          throw new Error('IDEMPOTENCY_CONFLICT: Same key with different request payload');
        }
        return { record: existing, isNew: false, completed: true };
      }

      if (existing.status === 'failed') {
        const claimed = await this.findOneAndUpdate(
          {
            _id: existing._id,
            status: 'failed',
            requestFingerprint: requestFingerprint,
            retryCount: { $lt: MAX_RETRIES },
          },
          {
            $set: {
              status: 'pending',
              lockedAt: new Date(),
              lockedBy: `${userId}-${Date.now()}`,
              requestFingerprint: requestFingerprint,
              error: null,
              fencingToken: crypto.randomUUID(),
              fencingExpiresAt: new Date(Date.now() + LEASE_DURATION_MS),
            },
            $inc: { retryCount: 1 },
          },
          { new: true }
        );

        if (!claimed) {
          const checkRecord = await this.findById(existing._id);
          if (checkRecord && checkRecord.retryCount >= MAX_RETRIES) {
            throw new Error('MAX_RETRIES_EXCEEDED: Maximum retry attempts reached');
          }
          throw new Error('CONCURRENT_RETRY: Failed to claim failed record');
        }

        return { record: claimed, isNew: true, retry: true };
      }

      if (existing.status === 'pending') {
        if (existing.requestFingerprint !== requestFingerprint) {
          throw new Error('IDEMPOTENCY_CONFLICT: Same key with different request payload');
        }

        if (existing.expiresAt <= new Date()) {
          throw new Error('IDEMPOTENCY_EXPIRED: Record has expired');
        }

        if (existing.fencingExpiresAt && existing.fencingExpiresAt <= new Date()) {
          const reclaimed = await this.findOneAndUpdate(
            {
              _id: existing._id,
              organization: existing.organization,
              user: existing.user,
              requestFingerprint: existing.requestFingerprint,
              status: 'pending',
              fencingExpiresAt: { $lt: new Date() },
              expiresAt: { $gt: new Date() },
            },
            {
              $set: {
                lockedAt: new Date(),
                lockedBy: `${userId}-${Date.now()}`,
                fencingToken: crypto.randomUUID(),
                fencingExpiresAt: new Date(Date.now() + LEASE_DURATION_MS),
                requestFingerprint: requestFingerprint,
              },
            },
            { new: true }
          );

          if (!reclaimed) {
            throw new Error('CONCURRENT_RECLAIM: Failed to reclaim stale lease');
          }

          return { record: reclaimed, isNew: true, stoleLock: true };
        }

        // Same fingerprint, valid lease - return existing record (idempotent)
        return { record: existing, isNew: false };
      }

      throw new Error(`UNEXPECTED_STATE: Record status is ${existing.status}`);
    }

    throw error;
  }
};

idempotencySchema.statics.complete = async function(params) {
  const { organization, user, idempotencyKey, method, path, response, fencingToken } = params;

  const record = await this.findOne({
    organization,
    user,
    idempotencyKey,
    method,
    path,
    fencingToken: params.fencingToken,
    fencingExpiresAt: { $gt: new Date() },
    status: 'pending',
  });

  if (!record) {
    throw new Error('FENCING_MISMATCH: Record not found, lease expired, or not pending');
  }

  const encryptedResponse = encrypt(response);

  const result = await this.findOneAndUpdate(
    {
      _id: record._id,
      fencingToken: params.fencingToken,
      status: 'pending',
      fencingExpiresAt: { $gt: new Date() },
    },
    {
      $set: {
        status: 'completed',
        completedAt: new Date(),
        encryptedResponse,
        lockedAt: null,
        lockedBy: null,
        fencingToken: null,
        fencingExpiresAt: null,
      },
    },
    { new: true }
  );

  if (!result) {
    throw new Error('FENCING_MISMATCH: Record not found, lease expired, or not pending');
  }

  return result;
};

idempotencySchema.statics.fail = async function(params) {
  const { organization, user, idempotencyKey, method, path, error, fencingToken } = params;

  const result = await this.findOneAndUpdate(
    {
      organization,
      user,
      idempotencyKey,
      method,
      path,
      fencingToken: params.fencingToken,
      status: 'pending',
      fencingExpiresAt: { $gt: new Date() },
    },
    {
      $set: {
        status: 'failed',
        completedAt: new Date(),
        error: {
          message: error.message,
          code: error.code,
        },
        lockedAt: null,
        lockedBy: null,
        fencingToken: null,
        fencingExpiresAt: null,
      },
    },
    { new: true }
  );

  if (!result) {
    throw new Error('FENCING_MISMATCH: Record not found, lease expired, or not pending');
  }

  return result;
};

idempotencySchema.statics.reclaimStaleLocks = async function() {
  const now = new Date();

  const staleRecords = await this.find({
    status: 'pending',
    fencingExpiresAt: { $lt: now },
    expiresAt: { $gt: now },
  }).select('_id requestFingerprint organization user');

  let reclaimedCount = 0;
  for (const record of staleRecords) {
    const result = await this.findOneAndUpdate(
      {
        _id: record._id,
        status: 'pending',
        fencingExpiresAt: { $lt: now },
        expiresAt: { $gt: now },
        organization: record.organization,
        user: record.user,
        requestFingerprint: record.requestFingerprint,
      },
      {
        $set: {
          lockedAt: new Date(),
          lockedBy: `reclaimer-${Date.now()}`,
          fencingToken: crypto.randomUUID(),
          fencingExpiresAt: new Date(Date.now() + LEASE_DURATION_MS),
        },
      },
      { new: true }
    );

    if (result) {
      reclaimedCount++;
    }
  }

  return { reclaimedCount, modifiedCount: reclaimedCount };
};

module.exports = mongoose.model('IdempotencyRecord', idempotencySchema);