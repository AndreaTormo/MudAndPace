const CartItem = require('../models/cart.item.model');

class CartItemRepository {
  async findByCartAndDeparture(cartId, departureId, session) {
    return CartItem.findOne({ cart_id: cartId, departure_id: departureId }, null, { session });
  }

  async findByCartWithDetails(cartId, session) {
    const query = CartItem.find({ cart_id: cartId })
      .sort({ created_At: 1, _id: 1 })
      .populate({
        path: 'departure_id',
        select: 'slug startDatetime endDatetime price status isActive eventId',
        populate: {
          path: 'eventId',
          select: 'name slug variants'
        }
      });
    return session ? query.session(session) : query;
  }

  async findByIdAndCart(itemId, cartId, session) {
    return CartItem.findOne({ _id: itemId, cart_id: cartId }, null, { session });
  }

  async create(data, session) {
    const [created] = await CartItem.create([data], { session });
    return created;
  }

  async updateById(id, data, session) {
    return CartItem.findOneAndUpdate(
      { _id: id },
      { $set: data },
      { new: true, runValidators: true, session }
    );
  }

  async removeById(id, session) {
    return CartItem.findOneAndDelete({ _id: id }, { session });
  }

  async clearByCart(cartId, session) {
    return CartItem.deleteMany({ cart_id: cartId }, { session });
  }

  async deleteByDepartureId(departureId, session) {
    return CartItem.deleteMany({ departure_id: departureId }, { session });
  }

  async aggregateTotals(cartId, session) {
    const pipeline = [
      { $match: { cart_id: cartId } },
      {
        $group: {
          _id: null,
          total: { $sum: '$total_price' },
          total_items: { $sum: '$quantity' }
        }
      }
    ];
    const rows = await (session ? CartItem.aggregate(pipeline).session(session) : CartItem.aggregate(pipeline));

    return {
      total: rows[0]?.total ?? 0,
      total_items: rows[0]?.total_items ?? 0
    };
  }
}

module.exports = new CartItemRepository();
