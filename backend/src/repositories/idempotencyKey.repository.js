const IdempotencyKey = require('../models/idempotency.key.model');
const { AppError } = require('../utils/appError');

class IdempotencyKeyRepository {
  async findCompleted(userId, key, scope = 'cart') {
    return IdempotencyKey.findOne({ user_id: userId ?? null, key, scope }).lean();
  }

  async createCompleted(data, session) {
    try {
      const [created] = await IdempotencyKey.create([data], { session });
      return created;
    } catch (error) {
      if (error?.code === 11000) {
        throw new AppError(
          'Ya hay otra petición idéntica en curso',
          409,
          'IDEMPOTENCY_IN_PROGRESS'
        );
      }
      throw error;
    }
  }
}

module.exports = new IdempotencyKeyRepository();
