jest.mock('../models/cart.model', () => ({
  findOneAndUpdate: jest.fn()
}));

const Cart = require('../models/cart.model');
const cartRepository = require('../repositories/cart.repository');

describe('CartRepository', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  test('migra un carrito legacy antes de devolverlo', async () => {
    const legacy = { _id: 'cart-1', version: 0 };
    Cart.findOneAndUpdate.mockResolvedValueOnce(legacy);

    const result = await cartRepository.getOrCreateByUserId('user-1', 'session-1');

    expect(Cart.findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(Cart.findOneAndUpdate).toHaveBeenNthCalledWith(
      1,
      { user_id: 'user-1', version: { $exists: false } },
      { $set: { version: 0 } },
      { new: true, runValidators: true, session: 'session-1' }
    );
    expect(result).toEqual(legacy);
  });

  test('usa el upsert normal cuando no hay un carrito legacy', async () => {
    const cart = { _id: 'cart-2', version: 3 };
    Cart.findOneAndUpdate.mockResolvedValueOnce(null).mockResolvedValueOnce(cart);

    const result = await cartRepository.getOrCreateByUserId('user-2');

    expect(Cart.findOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(Cart.findOneAndUpdate).toHaveBeenNthCalledWith(
      2,
      { user_id: 'user-2' },
      { $setOnInsert: { user_id: 'user-2', total: 0, total_items: 0, version: 0 } },
      { new: true, upsert: true, runValidators: true, session: undefined }
    );
    expect(result).toEqual(cart);
  });
});
