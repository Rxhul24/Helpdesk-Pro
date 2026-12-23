// Set up test environment BEFORE any imports
const crypto = require('crypto');
process.env.IDENTITY_SECRET = crypto.randomBytes(32).toString('base64');

// Now import after env is set
const { encrypt, decrypt, ALGORITHM, IV_LENGTH, AUTH_TAG_LENGTH, KEY_LENGTH } = require('../utils/encryption');

describe('Encryption Service', () => {
  describe('encrypt/decrypt round-trip', () => {
    test('encrypts and decrypts various data types correctly', () => {
      const testCases = [
        { string: 'simple string' },
        { number: 42 },
        { boolean: true },
        { array: [1, 2, 3, 'test'] },
        { object: { nested: { deep: 'value' } } },
        { nullValue: null },
        { unicode: '🎉 Unicode test 中文' },
        { empty: '' },
        { largeObject: { data: 'x'.repeat(10000) } },
      ];

      for (const testCase of testCases) {
        const encrypted = encrypt(testCase);
        expect(encrypted.body).toBeDefined();
        expect(encrypted.iv).toBeDefined();
        expect(encrypted.authTag).toBeDefined();
        expect(encrypted.algorithm).toBe(ALGORITHM);
        
        const decrypted = decrypt(encrypted);
        expect(decrypted).toEqual(testCase);
      }
    });

    test('produces different ciphertexts for same plaintext (random IV)', () => {
      const plaintext = { statusCode: 200, body: { value: 'same' } };
      
      const encrypted1 = encrypt(plaintext);
      const encrypted2 = encrypt(plaintext);
      
      // Same plaintext should produce different ciphertexts due to random IV
      expect(encrypted1.body).not.toBe(encrypted2.body);
      expect(encrypted1.iv).not.toBe(encrypted2.iv);
      expect(encrypted1.authTag).not.toBe(encrypted2.authTag);
      
      // But both should decrypt to same plaintext
      expect(decrypt(encrypted1)).toEqual(plaintext);
      expect(decrypt(encrypted2)).toEqual(plaintext);
    });

    test('encrypted structure has correct format', () => {
      const plaintext = { test: 'data' };
      const encrypted = encrypt(plaintext);
      
      expect(encrypted).toHaveProperty('body');
      expect(encrypted).toHaveProperty('iv');
      expect(encrypted).toHaveProperty('authTag');
      expect(encrypted).toHaveProperty('algorithm', ALGORITHM);
      
      // IV should be 12 bytes (base64 encoded)
      expect(Buffer.from(encrypted.iv, 'base64').length).toBe(IV_LENGTH);
      
      // Auth tag should be 16 bytes (base64 encoded)
      expect(Buffer.from(encrypted.authTag, 'base64').length).toBe(AUTH_TAG_LENGTH);
    });
  });

  describe('decrypt validation', () => {
    test('throws on missing encryptedResponse', () => {
      expect(() => decrypt(null)).toThrow('Invalid encrypted response structure');
      expect(() => decrypt(undefined)).toThrow('Invalid encrypted response structure');
      expect(() => decrypt({})).toThrow('Invalid encrypted response structure');
    });

    test('throws on missing body', () => {
      expect(() => decrypt({ iv: 'iv', authTag: 'tag' })).toThrow('Invalid encrypted response structure');
    });

    test('throws on missing iv', () => {
      expect(() => decrypt({ body: 'body', authTag: 'tag' })).toThrow('Invalid encrypted response structure');
    });

    test('throws on missing authTag', () => {
      expect(() => decrypt({ body: 'body', iv: 'iv' })).toThrow('Invalid encrypted response structure');
    });

    test('throws on unsupported algorithm', () => {
      const plaintext = { test: 'data' };
      const encrypted = encrypt(plaintext);
      encrypted.algorithm = 'unsupported-algorithm';
      
      expect(() => decrypt(encrypted)).toThrow('Unsupported algorithm');
    });

    test('throws on invalid IV length', () => {
      const plaintext = { test: 'data' };
      const encrypted = encrypt(plaintext);
      encrypted.iv = Buffer.from('short').toString('base64'); // Too short
      
      expect(() => decrypt(encrypted)).toThrow('Invalid IV length');
    });

    test('throws on invalid auth tag length', () => {
      const plaintext = { test: 'data' };
      const encrypted = encrypt(plaintext);
      encrypted.authTag = Buffer.from('short').toString('base64'); // Too short
      
      expect(() => decrypt(encrypted)).toThrow('Invalid auth tag length');
    });

    test('throws on tampered ciphertext', () => {
      const plaintext = { test: 'data' };
      const encrypted = encrypt(plaintext);
      
      // Tamper with the ciphertext
      encrypted.body = encrypted.body.slice(0, -1) + (encrypted.body.slice(-1) === 'a' ? 'b' : 'a');
      
      expect(() => decrypt(encrypted)).toThrow();
    });

    test('throws on tampered auth tag', () => {
      const plaintext = { test: 'data' };
      const encrypted = encrypt(plaintext);
      
      // Tamper with the auth tag by changing a byte in the decoded buffer
      const authTagBuffer = Buffer.from(encrypted.authTag, 'base64');
      authTagBuffer[0] = authTagBuffer[0] ^ 0xFF; // Flip all bits of first byte
      encrypted.authTag = authTagBuffer.toString('base64');
      
      expect(() => decrypt(encrypted)).toThrow();
    });

    test('throws on wrong key (different IDENTITY_SECRET)', () => {
      const plaintext = { test: 'data' };
      const encrypted = encrypt(plaintext);
      
      // Create a new encryption module with different key
      const originalSecret = process.env.IDENTITY_SECRET;
      process.env.IDENTITY_SECRET = crypto.randomBytes(32).toString('base64');
      
      jest.resetModules();
      const { decrypt: decryptWithNewKey } = require('../utils/encryption');
      
      expect(() => decryptWithNewKey(encrypted)).toThrow();
      
      process.env.IDENTITY_SECRET = originalSecret;
      jest.resetModules();
      require('../utils/encryption'); // Reload original
    });
  });

  describe('IDENTITY_SECRET validation', () => {
    test('throws when IDENTITY_SECRET not configured', () => {
      const originalSecret = process.env.IDENTITY_SECRET;
      
      jest.isolateModules(() => {
        delete process.env.IDENTITY_SECRET;
        
        const { encrypt: encryptNoSecret } = require('../utils/encryption');
        expect(() => encryptNoSecret({ test: 'data' })).toThrow('IDENTITY_SECRET not configured');
      });
      
      process.env.IDENTITY_SECRET = originalSecret;
    });

    test('throws when IDENTITY_SECRET decodes to wrong length', () => {
      const originalSecret = process.env.IDENTITY_SECRET;
      process.env.IDENTITY_SECRET = Buffer.from('short').toString('base64');
      jest.resetModules();
      
      const { encrypt: encryptShortKey } = require('../utils/encryption');
      expect(() => encryptShortKey({ test: 'data' })).toThrow('32 bytes');
      
      process.env.IDENTITY_SECRET = originalSecret;
      jest.resetModules();
      require('../utils/encryption'); // Reload original
    });

    test('throws when IDENTITY_SECRET is not valid base64', () => {
      const originalSecret = process.env.IDENTITY_SECRET;
      process.env.IDENTITY_SECRET = 'not-valid-base64!@#';
      jest.resetModules();
      
      const { encrypt: encryptInvalidB64 } = require('../utils/encryption');
      expect(() => encryptInvalidB64({ test: 'data' })).toThrow('IDENTITY_SECRET must decode to exactly 32 bytes');
      
      process.env.IDENTITY_SECRET = originalSecret;
      jest.resetModules();
      require('../utils/encryption'); // Reload original
    });
  });
});