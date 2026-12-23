const mongoose = require('mongoose');
const crypto = require('crypto');
const { IdempotencyRecord } = require('../models');
const { encrypt, decrypt } = require('../utils/encryption');

// Check if MongoDB is available
const MONGODB_URI = process.env.MONGODB_URI;
let mongoConnected = false;

const describeIfMongo = MONGODB_URI ? describe : describe.skip;
const testIfMongo = MONGODB_URI ? test : test.skip;

describeIfMongo('IdempotencyRecord Lifecycle', () => {
  let testOrg, testUser, testKey, testFingerprint, testUserId, baseParams;

  beforeAll(async () => {
    if (!MONGODB_URI) {
      console.log('⚠️  MONGODB_URI not set. Skipping IdempotencyRecord integration tests.');
      return;
    }
    try {
      await mongoose.connect(MONGODB_URI, {
        runtimeAdapters: {
          os: require('os')
        }
      });
      mongoConnected = true;
      await IdempotencyRecord.init();
    } catch (error) {
      console.error('❌ Failed to connect to MongoDB:', error.message);
    }
  });

  afterAll(async () => {
    if (mongoConnected) {
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    testOrg = new mongoose.Types.ObjectId();
    testUser = new mongoose.Types.ObjectId();
    testKey = 'test-key-' + Date.now();
    testFingerprint = 'fingerprint-' + Date.now();
    testUserId = 'user-123';

    baseParams = {
      organization: testOrg,
      user: testUser,
      idempotencyKey: testKey,
      method: 'POST',
      path: '/api/v1/tickets',
      requestFingerprint: testFingerprint,
      userId: testUserId,
    };

    await IdempotencyRecord.deleteMany({});
  });

  describe('reserve()', () => {
    testIfMongo('First request with new key succeeds and returns ownership', async () => {
      const result = await IdempotencyRecord.reserve(baseParams);
      
      expect(result.isNew).toBe(true);
      expect(result.completed).toBeUndefined();
      expect(result.record.status).toBe('pending');
      expect(result.record.fencingToken).toBeDefined();
      expect(result.record.fencingExpiresAt).toBeDefined();
      expect(result.record.lockedBy).toContain('user-123');
      expect(result.record.requestFingerprint).toBe(testFingerprint);
      expect(result.record.retryCount).toBe(0);
    });

    testIfMongo('Concurrent requests with same key and fingerprint both succeed (idempotent)', async () => {
      // Simulate two truly concurrent requests
      const [result1, result2] = await Promise.all([
        IdempotencyRecord.reserve(baseParams),
        IdempotencyRecord.reserve(baseParams),
      ]);
      
      // Both should succeed - one creates, one returns existing (idempotent)
      expect(result1.isNew).toBe(true);
      expect(result2.isNew).toBe(false);
      expect(result1.record._id.toString()).toBe(result2.record._id.toString());
      expect(result1.record.fencingToken).toBe(result2.record.fencingToken);
    });

    testIfMongo('Same key with different fingerprint throws IDEMPOTENCY_CONFLICT', async () => {
      await IdempotencyRecord.reserve(baseParams);
      
      await expect(IdempotencyRecord.reserve({
        ...baseParams,
        requestFingerprint: 'different-fingerprint',
      })).rejects.toThrow('IDEMPOTENCY_CONFLICT');
    });

    testIfMongo('Completed record returns stored response on retry', async () => {
      // First reserve and complete
      const { record } = await IdempotencyRecord.reserve(baseParams);
      await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 200, body: { ticketId: '123' } },
      });

      // Retry with same key
      const result = await IdempotencyRecord.reserve(baseParams);
      
      expect(result.isNew).toBe(false);
      expect(result.completed).toBe(true);
      expect(result.record.status).toBe('completed');
    });

    testIfMongo('Failed record can be retried with new ownership', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      await IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: record.fencingToken,
        error: new Error('Service unavailable'),
      });

      // Retry should succeed
      const result = await IdempotencyRecord.reserve(baseParams);
      
      expect(result.retry).toBe(true);
      expect(result.isNew).toBe(true);
      expect(result.record.status).toBe('pending');
      expect(result.record.retryCount).toBe(1);
    });

    testIfMongo('Stale lock can be reclaimed', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      // Manually age the lease
      await IdempotencyRecord.findByIdAndUpdate(record._id, {
        fencingExpiresAt: new Date(Date.now() - 60000),
      });
  
      const result = await IdempotencyRecord.reserve(baseParams);
      
      expect(result.stoleLock).toBe(true);
      expect(result.isNew).toBe(true);
      expect(result.record.fencingToken).not.toBe(record.fencingToken);
      expect(result.record.fencingExpiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    testIfMongo('Different fingerprint throws IDEMPOTENCY_CONFLICT regardless of state', async () => {
      // Reserve once, then complete
      const { record } = await IdempotencyRecord.reserve(baseParams);
      await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 200, body: {} },
      });

      // Try with different fingerprint - should throw IDEMPOTENCY_CONFLICT
      await expect(IdempotencyRecord.reserve({
        ...baseParams,
        requestFingerprint: 'different',
      })).rejects.toThrow('IDEMPOTENCY_CONFLICT');
    });

    testIfMongo('Failed record retry requires fingerprint match', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      await IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: record.fencingToken,
        error: new Error('Failed'),
      });

      // Retry with different fingerprint should fail
      await expect(IdempotencyRecord.reserve({
        ...baseParams,
        requestFingerprint: 'different',
      })).rejects.toThrow('IDEMPOTENCY_CONFLICT');
    });

    testIfMongo('Failed record retry with matching fingerprint succeeds', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      await IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: record.fencingToken,
        error: new Error('Failed'),
      });

      // Retry with SAME fingerprint should succeed
      const result = await IdempotencyRecord.reserve(baseParams);
      
      expect(result.retry).toBe(true);
      expect(result.isNew).toBe(true);
      expect(result.record.status).toBe('pending');
    });

    testIfMongo('Retry counter increments and max retries enforced', async () => {
      // Initial reserve
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      // First failure
      await IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: record.fencingToken,
        error: new Error('Failed'),
      });

      // Fail and retry 3 times (MAX_RETRIES = 3)
      for (let i = 0; i < 3; i++) {
        const { record: rec } = await IdempotencyRecord.reserve(baseParams);
        await IdempotencyRecord.fail({
          ...baseParams,
          fencingToken: rec.fencingToken,
          error: new Error('Failed'),
        });
      }
      
      // 5th reserve attempt (4th retry) should fail with MAX_RETRIES_EXCEEDED
      // retryCount is now 3 (after 3 retries), so next reserve should exceed MAX_RETRIES
      await expect(IdempotencyRecord.reserve(baseParams))
        .rejects.toThrow('MAX_RETRIES_EXCEEDED');
    });

    testIfMongo('Expired record throws IDEMPOTENCY_EXPIRED', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      // Age the record past expiration
      await IdempotencyRecord.findByIdAndUpdate(record._id, {
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(IdempotencyRecord.reserve(baseParams))
        .rejects.toThrow('IDEMPOTENCY_EXPIRED');
    });
  });

  describe('complete()', () => {
    testIfMongo('Successful completion with valid fencing token', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      const result = await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 201, body: { id: '123' } },
      });

      expect(result.status).toBe('completed');
      expect(result.completedAt).toBeDefined();
      expect(result.encryptedResponse).toBeDefined();
      expect(result.encryptedResponse.body).toBeDefined();
      expect(result.encryptedResponse.iv).toBeDefined();
      expect(result.encryptedResponse.authTag).toBeDefined();
      expect(result.encryptedResponse.algorithm).toBe('aes-256-gcm');
      expect(result.fencingToken).toBeNull();
      expect(result.fencingExpiresAt).toBeNull();
      expect(result.lockedAt).toBeNull();
      expect(result.lockedBy).toBeNull();
    });

    testIfMongo('Encrypted response can be decrypted back to original', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      const originalResponse = { statusCode: 201, body: { id: '123', data: 'test' } };
      
      await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: originalResponse,
      });

      const completed = await IdempotencyRecord.findById(record._id);
      const decrypted = decrypt(completed.encryptedResponse);
      
      expect(decrypted).toEqual(originalResponse);
    });

    testIfMongo('No plaintext response body in completed record', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 200, body: { secret: 'data' } },
      });

      const completed = await IdempotencyRecord.findById(record._id);
      // Response should be stored as encrypted structure, not plaintext
      expect(completed.encryptedResponse.body).toBeDefined();
      expect(typeof completed.encryptedResponse.body).toBe('string');
      // The encrypted body should not be readable as plaintext JSON
      expect(completed.encryptedResponse.body).not.toContain('secret');
      expect(completed.response).toBeUndefined(); // No plaintext response field
    });

    testIfMongo('Expired fencing token rejects completion', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      // Age the fencing token
      await IdempotencyRecord.findByIdAndUpdate(record._id, {
        fencingExpiresAt: new Date(Date.now() - 1000),
      });

      await expect(IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 201, body: { id: '123' } },
      })).rejects.toThrow('FENCING_MISMATCH');
    });

    testIfMongo('Stale fencing token after lock reclamation rejects completion', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      // Another worker reclaims the lock
      await IdempotencyRecord.findOneAndUpdate(
        { _id: record._id, fencingToken: record.fencingToken, status: 'pending' },
        {
          $set: {
            fencingToken: crypto.randomUUID(),
            fencingExpiresAt: new Date(Date.now() + 30000),
            lockedBy: 'other-worker',
            lockedAt: new Date(),
          },
        }
      );

      // Original worker tries to complete
      await expect(IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 201, body: { id: '123' } },
      })).rejects.toThrow('FENCING_MISMATCH');
    });

    testIfMongo('Completed record cannot be completed again', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 200, body: {} },
      });

      // Try to complete again with same token
      await expect(IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 200, body: {} },
      })).rejects.toThrow('FENCING_MISMATCH');
    });
  });

  describe('fail()', () => {
    testIfMongo('Failed with valid fencing token', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      const result = await IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: record.fencingToken,
        error: new Error('Service unavailable'),
      });

      expect(result.status).toBe('failed');
      expect(result.error.message).toBe('Service unavailable');
      expect(result.fencingToken).toBeNull();
      expect(result.fencingExpiresAt).toBeNull();
    });

    testIfMongo('Rejects invalid fencing token', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      await expect(IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: 'invalid-token',
        error: new Error('Test'),
      })).rejects.toThrow('FENCING_MISMATCH');
    });

    testIfMongo('Expired fencing token rejects failure', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      // Age the fencing token
      await IdempotencyRecord.findByIdAndUpdate(record._id, {
        fencingExpiresAt: new Date(Date.now() - 1000),
      });

      await expect(IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: record.fencingToken,
        error: new Error('Test'),
      })).rejects.toThrow('FENCING_MISMATCH');
    });

    testIfMongo('Rejects mismatched fencing token', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      await expect(IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: 'wrong-token',
        error: new Error('Test'),
      })).rejects.toThrow('FENCING_MISMATCH');
    });

    testIfMongo('Completed record cannot be failed', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 200, body: {} },
      });

      await expect(IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: record.fencingToken,
        error: new Error('Test'),
      })).rejects.toThrow('FENCING_MISMATCH');
    });

    testIfMongo('Failed record can be failed again (new attempt)', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      await IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: record.fencingToken,
        error: new Error('First failure'),
      });

      // Retry and fail again
      const { record: rec2 } = await IdempotencyRecord.reserve(baseParams);
      const result = await IdempotencyRecord.fail({
        ...baseParams,
        fencingToken: rec2.fencingToken,
        error: new Error('Second failure'),
      });

      expect(result.status).toBe('failed');
      expect(result.error.message).toBe('Second failure');
      expect(result.retryCount).toBe(1);
    });
  });

  describe('Stale lock reclamation', () => {
    testIfMongo('reclaimStaleLocks assigns fresh tokens and leases to stale records', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      // Age the lease
      await IdempotencyRecord.findByIdAndUpdate(record._id, {
        fencingExpiresAt: new Date(Date.now() - 60000),
      });

      const result = await IdempotencyRecord.reclaimStaleLocks();
      
      expect(result.reclaimedCount).toBe(1);
      expect(result.modifiedCount).toBe(1);
      
      const updated = await IdempotencyRecord.findById(record._id);
      // Should have fresh token and lease, NOT null
      expect(updated.fencingToken).toBeDefined();
      expect(updated.fencingExpiresAt).toBeDefined();
      expect(updated.fencingExpiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(updated.lockedAt).toBeDefined();
      expect(updated.lockedBy).toBeDefined();
      expect(updated.status).toBe('pending');
      expect(updated.requestFingerprint).toBe(testFingerprint);
    });

    testIfMongo('reclaimStaleLocks does not reclaim expired records', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      // Age the record past expiration
      await IdempotencyRecord.findByIdAndUpdate(record._id, {
        fencingExpiresAt: new Date(Date.now() - 60000),
        expiresAt: new Date(Date.now() - 1000),
      });

      const result = await IdempotencyRecord.reclaimStaleLocks();
      
      expect(result.reclaimedCount).toBe(0);
      
      const updated = await IdempotencyRecord.findById(record._id);
      // Should remain unchanged (still stale)
      expect(updated.fencingExpiresAt.getTime()).toBeLessThan(Date.now());
    });

    testIfMongo('reclaimStaleLocks does not reclaim completed records', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: { statusCode: 200, body: {} },
      });

      // Age the completed record's old lease timestamp
      await IdempotencyRecord.findByIdAndUpdate(record._id, {
        fencingExpiresAt: new Date(Date.now() - 60000),
      });

      const result = await IdempotencyRecord.reclaimStaleLocks();
      
      expect(result.reclaimedCount).toBe(0);
      
      const updated = await IdempotencyRecord.findById(record._id);
      expect(updated.status).toBe('completed');
    });

    testIfMongo('reclaimStaleLocks handles multiple stale records', async () => {
      // Create multiple stale records
      const keys = ['key-1', 'key-2', 'key-3'];
      for (const key of keys) {
        const { record } = await IdempotencyRecord.reserve({
          ...baseParams,
          idempotencyKey: key,
          requestFingerprint: `fp-${key}`,
        });
        await IdempotencyRecord.findByIdAndUpdate(record._id, {
          fencingExpiresAt: new Date(Date.now() - 60000),
        });
      }

      const result = await IdempotencyRecord.reclaimStaleLocks();
      
      expect(result.reclaimedCount).toBe(3);
      
      // Verify all have fresh tokens
      for (const key of keys) {
        const record = await IdempotencyRecord.findOne({ idempotencyKey: key });
        expect(record.fencingToken).toBeDefined();
        expect(record.fencingExpiresAt.getTime()).toBeGreaterThan(Date.now());
      }
    });
  });

  describe('Encrypted response storage', () => {
    testIfMongo('Completed response stored as encrypted structure', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      
      await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: {
          statusCode: 200,
          body: { data: 'test' },
          headers: { 'content-type': 'application/json' },
        },
      });

      const completed = await IdempotencyRecord.findById(record._id);
      expect(completed.encryptedResponse).toBeDefined();
      expect(completed.encryptedResponse.body).toBeDefined();
      expect(completed.encryptedResponse.iv).toBeDefined();
      expect(completed.encryptedResponse.authTag).toBeDefined();
      expect(completed.encryptedResponse.algorithm).toBe('aes-256-gcm');
    });

    testIfMongo('Encrypted response round-trip works correctly', async () => {
      const { record } = await IdempotencyRecord.reserve(baseParams);
      const originalResponse = {
        statusCode: 201,
        body: { ticketId: 'TKT-123', items: [1, 2, 3] },
        headers: { 'content-type': 'application/json' },
      };
      
      await IdempotencyRecord.complete({
        ...baseParams,
        fencingToken: record.fencingToken,
        response: originalResponse,
      });

      const completed = await IdempotencyRecord.findById(record._id);
      const decrypted = decrypt(completed.encryptedResponse);
      
      expect(decrypted).toEqual(originalResponse);
    });

    testIfMongo('Different responses produce different ciphertexts', async () => {
      const { record: r1 } = await IdempotencyRecord.reserve({
        ...baseParams,
        idempotencyKey: 'key-1',
      });
      const { record: r2 } = await IdempotencyRecord.reserve({
        ...baseParams,
        idempotencyKey: 'key-2',
      });
      
      await IdempotencyRecord.complete({
        ...baseParams,
        idempotencyKey: 'key-1',
        fencingToken: r1.fencingToken,
        response: { statusCode: 200, body: { value: 'same' } },
      });
      await IdempotencyRecord.complete({
        ...baseParams,
        idempotencyKey: 'key-2',
        fencingToken: r2.fencingToken,
        response: { statusCode: 200, body: { value: 'same' } },
      });

      const c1 = await IdempotencyRecord.findById(r1._id);
      const c2 = await IdempotencyRecord.findById(r2._id);
      
      // Same plaintext should produce different ciphertexts due to random IV
      expect(c1.encryptedResponse.body).not.toBe(c2.encryptedResponse.body);
      expect(c1.encryptedResponse.iv).not.toBe(c2.encryptedResponse.iv);
    });
  });
});