const mongoose = require('mongoose');
const { Organization, User, Session, IdempotencyRecord } = require('../models');

describe('Model Indexes', () => {
  let connected = false;
  let MONGODB_URI;

  beforeAll(async () => {
    // Read MONGODB_URI here (after jest.setup.js has loaded .env)
    MONGODB_URI = process.env.MONGODB_URI;
    
    if (!MONGODB_URI) {
      console.log('⚠️  MONGODB_URI not set. Skipping index tests.');
      return;
    }
    try {
      await mongoose.connect(MONGODB_URI, {
        runtimeAdapters: {
          os: require('os')
        }
      });
      connected = true;
      
      // Ensure all model indexes are initialized before inspection
      await Promise.all([
        Organization.init(),
        User.init(),
        Session.init(),
        IdempotencyRecord.init(),
      ]);
    } catch (error) {
      console.error('❌ Failed to connect to MongoDB for index tests:', error.message);
    }
  });

  afterAll(async () => {
    if (connected) {
      await mongoose.disconnect();
    }
  });

  test('Organization indexes', async () => {
    const indexes = await Organization.collection.indexes();
    const indexKeys = indexes.map(i => JSON.stringify(i.key));
    
    expect(indexKeys).toContainEqual(JSON.stringify({ slug: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ domain: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ status: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ 'metadata.createdBy': 1 }));
    
    // Verify no duplicates
    const slugIndexes = indexes.filter(i => JSON.stringify(i.key) === JSON.stringify({ slug: 1 }));
    expect(slugIndexes.length).toBe(1);
    
    const domainIndexes = indexes.filter(i => JSON.stringify(i.key) === JSON.stringify({ domain: 1 }));
    expect(domainIndexes.length).toBe(1);
  });

  test('User indexes', async () => {
    const indexes = await User.collection.indexes();
    const indexKeys = indexes.map(i => JSON.stringify(i.key));
    
    expect(indexKeys).toContainEqual(JSON.stringify({ email: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ organization: 1, role: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ organization: 1, status: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ emailVerified: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ 'metadata.createdBy': 1 }));
    
    // Verify NO duplicate email index
    const emailIndexes = indexes.filter(i => JSON.stringify(i.key) === JSON.stringify({ email: 1 }));
    expect(emailIndexes.length).toBe(1);
    
    // Verify NO organization_1_email_1 compound index
    const compoundEmailIndexes = indexes.filter(i => 
      JSON.stringify(i.key) === JSON.stringify({ organization: 1, email: 1 })
    );
    expect(compoundEmailIndexes.length).toBe(0);
  });

  test('Session indexes', async () => {
    const indexes = await Session.collection.indexes();
    const indexKeys = indexes.map(i => JSON.stringify(i.key));
    
    // Compound index for atomic rotation (covers hash-only queries via prefix)
    expect(indexKeys).toContainEqual(JSON.stringify({ refreshTokenHash: 1, refreshTokenFamily: 1 }));
    
    // Standalone family index for admin queries
    expect(indexKeys).toContainEqual(JSON.stringify({ refreshTokenFamily: 1 }));
    
    expect(indexKeys).toContainEqual(JSON.stringify({ user: 1, revokedAt: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ organization: 1, revokedAt: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ expiresAt: 1 }));
    
    // Verify no duplicate refreshTokenHash standalone index
    const refreshTokenHashIndexes = indexes.filter(i => 
      JSON.stringify(i.key) === JSON.stringify({ refreshTokenHash: 1 })
    );
    expect(refreshTokenHashIndexes.length).toBe(0);
    
    // Verify single TTL index on expiresAt
    const ttlIndexes = indexes.filter(i => i.expireAfterSeconds === 0);
    expect(ttlIndexes.length).toBe(1);
    expect(JSON.stringify(ttlIndexes[0].key)).toBe(JSON.stringify({ expiresAt: 1 }));
  });

  test('IdempotencyRecord indexes', async () => {
    const indexes = await IdempotencyRecord.collection.indexes();
    const indexKeys = indexes.map(i => JSON.stringify(i.key));
    
    // Compound unique index
    expect(indexKeys).toContainEqual(JSON.stringify({ 
      organization: 1, 
      user: 1, 
      idempotencyKey: 1, 
      method: 1, 
      path: 1 
    }));
    
    // Verify unique
    const compound = indexes.find(i => 
      JSON.stringify(i.key) === JSON.stringify({ 
        organization: 1, 
        user: 1, 
        idempotencyKey: 1, 
        method: 1, 
        path: 1 
      })
    );
    expect(compound).toBeDefined();
    expect(compound.unique).toBe(true);
    
    expect(indexKeys).toContainEqual(JSON.stringify({ status: 1 }));
    expect(indexKeys).toContainEqual(JSON.stringify({ expiresAt: 1 }));
    
    // Verify TTL on expiresAt
    const ttlIndex = indexes.find(i => i.expireAfterSeconds === 0);
    expect(ttlIndex).toBeDefined();
    expect(JSON.stringify(ttlIndex.key)).toBe(JSON.stringify({ expiresAt: 1 }));
    
    // Verify no duplicate indexes
    const statusIndexes = indexes.filter(i => JSON.stringify(i.key) === JSON.stringify({ status: 1 }));
    expect(statusIndexes.length).toBe(1);
    
    const expiresIndexes = indexes.filter(i => JSON.stringify(i.key) === JSON.stringify({ expiresAt: 1 }));
    expect(expiresIndexes.length).toBe(1);
  });
});