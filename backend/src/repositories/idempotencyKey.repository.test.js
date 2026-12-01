jest.mock('../models/idempotency.key.model', () => ({
  create: jest.fn(),
  findOne: jest.fn()
}));

const IdempotencyKey = require('../models/idempotency.key.model');
const idempotencyKeyRepository = require('../repositories/idempotencyKey.repository');

describe('IdempotencyKeyRepository', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  test('busca sólo claves completadas del usuario', async () => {
    const lean = jest.fn().mockResolvedValue({ key: 'key-1' });
    IdempotencyKey.findOne.mockReturnValue({ lean });

    const result = await idempotencyKeyRepository.findCompleted('user-1', 'key-1');

    expect(IdempotencyKey.findOne).toHaveBeenCalledWith({ user_id: 'user-1', key: 'key-1' });
    expect(result).toEqual({ key: 'key-1' });
  });

  test('convierte un índice duplicado en conflicto de idempotencia', async () => {
    const duplicate = Object.assign(new Error('duplicate key'), { code: 11000 });
    IdempotencyKey.create.mockRejectedValue(duplicate);

    await expect(
      idempotencyKeyRepository.createCompleted({ key: 'key-1' }, 'session-1')
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'IDEMPOTENCY_IN_PROGRESS'
    });

    expect(IdempotencyKey.create).toHaveBeenCalledWith([{ key: 'key-1' }], { session: 'session-1' });
  });
});
