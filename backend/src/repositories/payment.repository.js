const Payment = require('../models/payment.model');

class PaymentRepository {
  async create(data, session) {
    const [created] = await Payment.create([data], { session });
    return created;
  }

  async findById(id, session) {
    const query = Payment.findById(id);
    if (session) query.session(session);
    return query;
  }

  async findByOrderId(orderId, session) {
    const query = Payment.findOne({ orderId });
    if (session) query.session(session);
    return query;
  }

  async findByOrderIds(orderIds) {
    if (!orderIds.length) return [];
    return Payment.find({ orderId: { $in: orderIds } }).lean();
  }

  async findByExternalPaymentId(externalPaymentId, session) {
    if (!externalPaymentId) return null;
    const query = Payment.findOne({ externalPaymentId });
    if (session) query.session(session);
    return query;
  }

  async setMethod(id, method, provider = method, session) {
    return Payment.findOneAndUpdate(
      { _id: id, status: 'pending' },
      { $set: { method, provider } },
      { new: true, runValidators: true, session }
    );
  }

  async attachStripeIntent(id, { externalPaymentId, idempotencyKey = null }, session) {
    return Payment.findOneAndUpdate(
      { _id: id, status: 'pending', externalPaymentId: null, method: 'stripe', provider: 'stripe' },
      {
        $set: {
          externalPaymentId,
          idempotencyKey,
          method: 'stripe',
          provider: 'stripe'
        }
      },
      { new: true, runValidators: true, session }
    );
  }

  async markPaid(id, metadata = {}, session) {
    const update = {
      status: 'paid',
      paidAt: metadata.paidAt ?? new Date()
    };
    if (metadata.provider) update.provider = metadata.provider;
    if (metadata.method) update.method = metadata.method;
    if (metadata.externalPaymentId) update.externalPaymentId = metadata.externalPaymentId;
    if (metadata.lastWebhookEventId) update.lastWebhookEventId = metadata.lastWebhookEventId;

    return Payment.findOneAndUpdate(
      { _id: id, status: 'pending' },
      { $set: update },
      { new: true, runValidators: true, session }
    );
  }

  async markFailed(id, reason = null, metadata = {}, session) {
    const update = {
      status: 'failed',
      failedAt: metadata.failedAt ?? new Date(),
      failureReason: reason ?? null
    };
    if (metadata.lastWebhookEventId) update.lastWebhookEventId = metadata.lastWebhookEventId;

    return Payment.findOneAndUpdate(
      { _id: id, status: 'pending' },
      { $set: update },
      { new: true, runValidators: true, session }
    );
  }

  async findPaginated({ filter = {}, sort = { created_At: -1, _id: -1 }, page = 1, pageSize = 10 }) {
    const skip = (page - 1) * pageSize;
    const [data, total] = await Promise.all([
      Payment.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
      Payment.countDocuments(filter)
    ]);
    return { data, total };
  }

  async countPending() {
    return Payment.countDocuments({ status: 'pending' });
  }
}

module.exports = new PaymentRepository();
