const Cart = require('../models/cart.model');

class CartRepository {
  async getOrCreateByUserId(userId, session) {
    const legacyCart = await Cart.findOneAndUpdate(
      { user_id: userId, version: { $exists: false } },
      { $set: { version: 0, status: 'active', orderId: null, processedAt: null } },
      { new: true, runValidators: true, session }
    );
    if (legacyCart) return legacyCart;

    const cart = await Cart.findOneAndUpdate(
      { user_id: userId },
      {
        $setOnInsert: {
          user_id: userId,
          total: 0,
          total_items: 0,
          version: 0,
          status: 'active',
          orderId: null,
          processedAt: null
        }
      },
      { new: true, upsert: true, runValidators: true, session }
    );

    if (cart?.status === 'processed') {
      return Cart.findOneAndUpdate(
        { _id: cart._id, status: 'processed' },
        {
          $set: {
            status: 'active',
            orderId: null,
            processedAt: null,
            total: 0,
            total_items: 0
          },
          $inc: { version: 1 }
        },
        { new: true, runValidators: true, session }
      );
    }

    return cart;
  }

  async updateVersionAndTotals(id, expectedVersion, totals, session) {
    return Cart.findOneAndUpdate(
      { _id: id, version: expectedVersion },
      {
        $set: { total: totals.total, total_items: totals.total_items },
        $inc: { version: 1 }
      },
      { new: true, runValidators: true, session }
    );
  }

  async markProcessed(id, expectedVersion, orderId, session) {
    return Cart.findOneAndUpdate(
      { _id: id, version: expectedVersion, status: 'active' },
      {
        $set: {
          status: 'processed',
          orderId,
          processedAt: new Date(),
          total: 0,
          total_items: 0
        },
        $inc: { version: 1 }
      },
      { new: true, runValidators: true, session }
    );
  }
}

module.exports = new CartRepository();
