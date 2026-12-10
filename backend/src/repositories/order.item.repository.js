const OrderItem = require('../models/order.item.model');

class OrderItemRepository {
  async createMany(items, session) {
    if (!items.length) return [];
    return OrderItem.create(items, { session, ordered: true });
  }

  async findByOrderId(orderId, session) {
    const query = OrderItem.find({ orderId }).sort({ _id: 1 });
    if (session) query.session(session);
    return query;
  }

  async findByOrderIds(orderIds) {
    if (!orderIds.length) return [];
    return OrderItem.find({ orderId: { $in: orderIds } })
      .populate({ path: 'eventId', select: 'name slug' })
      .lean();
  }

  async existsByDepartureId(departureId) {
    return Boolean(await OrderItem.exists({ departureId }));
  }
}

module.exports = new OrderItemRepository();
