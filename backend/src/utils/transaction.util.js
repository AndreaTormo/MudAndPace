const mongoose = require('mongoose');
const { AppError } = require('./appError');

const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_BASE_DELAY_MS = 50;

function isTransactionUnsupported(error) {
  const message = [error?.message, error?.errmsg, error?.codeName].filter(Boolean).join(' ');
  return (
    String(error?.code) === '20' &&
    /Transaction numbers are only allowed on a replica set member or mongos/i.test(message)
  );
}

function isTransientMongoError(error) {
  if (!error || error instanceof AppError) return false;
  if (typeof error.hasErrorLabel === 'function') {
    if (
      error.hasErrorLabel('TransientTransactionError') ||
      error.hasErrorLabel('UnknownTransactionCommitResult')
    ) {
      return true;
    }
  }
  const labels = Array.isArray(error.errorLabels) ? error.errorLabels : [];
  if (
    labels.includes('TransientTransactionError') ||
    labels.includes('UnknownTransactionCommitResult')
  ) {
    return true;
  }
  const code = Number(error.code);
  return code === 112 || code === 251 || error.codeName === 'WriteConflict';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runTransactionWithRetry(work, options = {}) {
  const maxRetries = Number.isInteger(options.maxRetries) ? options.maxRetries : DEFAULT_MAX_RETRIES;
  const baseDelayMs = Number.isFinite(options.baseDelayMs) ? options.baseDelayMs : DEFAULT_BASE_DELAY_MS;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (error) {
      if (isTransactionUnsupported(error)) {
        throw new AppError(
          'Esta operación requiere soporte de transacciones en MongoDB',
          503,
          'TRANSACTIONS_REQUIRED'
        );
      }

      if (isTransientMongoError(error) && attempt < maxRetries) {
        const delay = baseDelayMs * 2 ** attempt + Math.floor(Math.random() * 25);
        await sleep(delay);
        continue;
      }

      throw error;
    } finally {
      await session.endSession();
    }
  }
}

module.exports = {
  DEFAULT_MAX_RETRIES,
  DEFAULT_BASE_DELAY_MS,
  isTransactionUnsupported,
  isTransientMongoError,
  runTransactionWithRetry
};
