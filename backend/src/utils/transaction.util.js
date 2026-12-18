const mongoose = require('mongoose');
const { AppError } = require('./appError');

const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_BASE_DELAY_MS = 50;

function transactionsRequiredError() {
  return new AppError(
    'Esta operación requiere MongoDB configurado como replica set o mongos',
    503,
    'TRANSACTIONS_REQUIRED'
  );
}

async function assertTransactionsSupported() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    throw new AppError('MongoDB no está conectado', 503, 'DATABASE_UNAVAILABLE');
  }

  let hello;
  try {
    hello = await mongoose.connection.db.admin().command({ hello: 1 });
  } catch (error) {
    if (isTransactionUnsupported(error)) {
      throw transactionsRequiredError();
    }
    console.error('No se pudo comprobar el soporte de transacciones de MongoDB:', error);
    throw new AppError(
      'No se pudo comprobar el soporte de transacciones de MongoDB',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }

  if (!hello.setName && hello.msg !== 'isdbgrid') {
    throw transactionsRequiredError();
  }
}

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

  await assertTransactionsSupported();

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
        throw transactionsRequiredError();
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
  assertTransactionsSupported,
  isTransactionUnsupported,
  isTransientMongoError,
  runTransactionWithRetry
};
