const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

function getIdentityKey() {
  const secret = process.env.IDENTITY_SECRET;
  if (!secret) {
    throw new Error('IDENTITY_SECRET not configured');
  }
  
  try {
    const decoded = Buffer.from(secret, 'base64');
    if (decoded.length !== KEY_LENGTH) {
      throw new Error('IDENTITY_SECRET must decode to exactly 32 bytes');
    }
    return decoded;
  } catch (error) {
    if (error.message.includes('32 bytes')) throw error;
    throw new Error('IDENTITY_SECRET must be valid base64');
  }
}

function encrypt(plaintext) {
  const key = getIdentityKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let ciphertext;
  if (typeof plaintext === 'string') {
    ciphertext = cipher.update(plaintext, 'utf8', 'base64');
    ciphertext += cipher.final('base64');
  } else {
    const json = JSON.stringify(plaintext);
    ciphertext = cipher.update(json, 'utf8', 'base64');
    ciphertext += cipher.final('base64');
  }
  
  const authTag = cipher.getAuthTag();
  
  return {
    body: ciphertext,
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    algorithm: ALGORITHM,
  };
}

function decrypt(encryptedResponse) {
  const key = getIdentityKey();
  
  if (!encryptedResponse || !encryptedResponse.body || !encryptedResponse.iv || !encryptedResponse.authTag) {
    throw new Error('Invalid encrypted response structure');
  }
  
  if (encryptedResponse.algorithm !== ALGORITHM) {
    throw new Error(`Unsupported algorithm: ${encryptedResponse.algorithm}`);
  }
  
  const iv = Buffer.from(encryptedResponse.iv, 'base64');
  const authTag = Buffer.from(encryptedResponse.authTag, 'base64');
  
  if (iv.length !== IV_LENGTH) {
    throw new Error('Invalid IV length');
  }
  
  if (authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error('Invalid auth tag length');
  }
  
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  
  let plaintext = decipher.update(encryptedResponse.body, 'base64', 'utf8');
  plaintext += decipher.final('utf8');
  
  try {
    return JSON.parse(plaintext);
  } catch {
    return plaintext;
  }
}

module.exports = {
  encrypt,
  decrypt,
  ALGORITHM,
  IV_LENGTH,
  AUTH_TAG_LENGTH,
  KEY_LENGTH,
};