const bcrypt = require('bcrypt');
const { config } = require('../../config/env');

const BCRYPT_COST = config.bcrypt.cost;

async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

module.exports = {
  hashPassword,
  verifyPassword,
  BCRYPT_COST,
};