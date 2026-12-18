const mongoose = require('mongoose');
const { runTransactionWithRetry } = require('./transaction.util');

describe('runTransactionWithRetry topology guard', () => {
  let originalReadyState;
  let originalDb;

  beforeEach(() => {
    originalReadyState = mongoose.connection.readyState;
    originalDb = mongoose.connection.db;
    mongoose.connection.readyState = 1;
  });

  afterEach(() => {
    mongoose.connection.readyState = originalReadyState;
    mongoose.connection.db = originalDb;
    jest.restoreAllMocks();
  });

  it('returns an explicit error on standalone MongoDB before starting a transaction', async () => {
    const work = jest.fn();
    mongoose.connection.db = {
      admin: () => ({
        command: jest.fn().mockResolvedValue({ isWritablePrimary: true })
      })
    };

    await expect(runTransactionWithRetry(work)).rejects.toMatchObject({
      code: 'TRANSACTIONS_REQUIRED',
      statusCode: 503
    });
    expect(work).not.toHaveBeenCalled();
  });

  it('executes a transaction when MongoDB reports a replica set', async () => {
    mongoose.connection.db = {
      admin: () => ({
        command: jest.fn().mockResolvedValue({ setName: 'rs0' })
      })
    };
    const session = {
      withTransaction: jest.fn(async (work) => work()),
      endSession: jest.fn()
    };
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);

    await expect(runTransactionWithRetry(async () => 'done')).resolves.toBe('done');
    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });
});
