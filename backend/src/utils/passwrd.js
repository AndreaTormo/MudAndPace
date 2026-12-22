const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const BCRYPT_ROUNDS = 12;
let dummyPasswordHash = null;

function getDummyPasswordHash() {
  if (!dummyPasswordHash) {
    dummyPasswordHash = bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), BCRYPT_ROUNDS);
  }
  return dummyPasswordHash;
}

async function comparePassword(plain, hash) {
  return bcrypt.compare(plain, hash || getDummyPasswordHash());
}

module.exports = { comparePassword };
