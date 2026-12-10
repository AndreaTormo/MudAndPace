const Order = require('../models/order.model');

class OrderRepository {
  async create(data, session) {
    const [created] = await Order.create([data], { session });
    return created;
  }

  async findById(id, session) {
    const query = Order.findById(id);
    if (session) query.session(session);
    return query;
  }

  async findPendingIdsByUserId(userId) {
    const rows = await Order.find({ userId, status: 'pending' }).select('_id').lean();
    return rows.map((row) => String(row._id));
  }

  async markPaid(id, session) {
    return Order.findOneAndUpdate(
      { _id: id, status: 'pending' },
      { $set: { status: 'paid' } },
      { new: true, runValidators: true, session }
    );
  }

  async markCancelled(id, session) {
    return Order.findOneAndUpdate(
      { _id: id, status: 'pending' },
      { $set: { status: 'cancelled' } },
      { new: true, runValidators: true, session }
    );
  }

  async markCancelledFromPaid(id, session) {
    return Order.findOneAndUpdate(
      { _id: id, status: 'paid' },
      { $set: { status: 'cancelled' } },
      { new: true, runValidators: true, session }
    );
  }

  async findPaginated({ filter = {}, sort = { created_At: -1, _id: -1 }, page = 1, pageSize = 10 }) {
    const skip = (page - 1) * pageSize;
    const [data, total] = await Promise.all([
      Order.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(pageSize)
        .populate({ path: 'userId', select: 'name email' })
        .lean(),
      Order.countDocuments(filter)
    ]);
    return { data, total };
  }

  async summarize() {
    const [agg] = await Order.aggregate([
      {
        $group: {
          _id: null,
          orderCount: { $sum: 1 },
          totalInvoiced: {
            $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$amount', 0] }
          }
        }
      }
    ]);
    return {
      orderCount: agg?.orderCount ?? 0,
      totalInvoiced: agg?.totalInvoiced ?? 0
    };
  }
}

module.exports = new OrderRepository();
