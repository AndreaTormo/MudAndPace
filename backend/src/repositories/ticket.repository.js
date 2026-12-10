const Ticket = require('../models/ticket.model');

const POPULATE_DETAILS = [
  { path: 'userId', select: 'name email' },
  { path: 'departureId', select: 'slug startDatetime endDatetime price status isActive eventId' },
  { path: 'eventId', select: 'name slug' },
  { path: 'orderId', select: 'amount currency status created_At' }
];

class TicketRepository {
  async createMany(tickets, session) {
    if (!tickets.length) return [];
    return Ticket.create(tickets, { session, ordered: true });
  }

  async findById(id, session) {
    const query = Ticket.findById(id);
    if (session) query.session(session);
    return query;
  }

  async findByIdWithDetails(id) {
    return Ticket.findById(id).populate(POPULATE_DETAILS).lean();
  }

  async findByOrderId(orderId, session) {
    const query = Ticket.find({ orderId }).sort({ seatIndex: 1, _id: 1 });
    if (session) query.session(session);
    return query;
  }

  async findOverdueOrderIds(now = new Date(), limit = 50, orderId = null) {
    const match = {
      status: 'pending_payment',
      expiresAt: { $lt: now }
    };
    if (orderId) match.orderId = orderId;

    const rows = await Ticket.aggregate([
      { $match: match },
      { $group: { _id: '$orderId', earliestExpire: { $min: '$expiresAt' } } },
      { $sort: { earliestExpire: 1 } },
      { $limit: limit }
    ]);
    return rows.map((row) => row._id);
  }

  async confirmByOrderId(orderId, confirmedAt = new Date(), session) {
    return Ticket.updateMany(
      { orderId, status: 'pending_payment' },
      { $set: { status: 'confirmed', confirmedAt } },
      { session }
    );
  }

  async expireByOrderId(orderId, now = new Date(), session) {
    const candidates = await Ticket.find({
      orderId,
      status: 'pending_payment',
      expiresAt: { $lt: now }
    })
      .select('_id departureId')
      .session(session)
      .lean();

    if (!candidates.length) {
      return [];
    }

    const ids = candidates.map((item) => item._id);
    const result = await Ticket.updateMany(
      { _id: { $in: ids }, status: 'pending_payment' },
      { $set: { status: 'expired', expiredAt: now } },
      { session }
    );

    if (!result.modifiedCount) {
      return [];
    }

    return candidates;
  }

  async cancelByOrderId(orderId, cancelledAt = new Date(), session) {
    const candidates = await Ticket.find({
      orderId,
      status: 'pending_payment'
    })
      .select('_id departureId')
      .session(session)
      .lean();

    if (!candidates.length) {
      return [];
    }

    const ids = candidates.map((item) => item._id);
    const result = await Ticket.updateMany(
      { _id: { $in: ids }, status: 'pending_payment' },
      { $set: { status: 'cancelled', cancelledAt } },
      { session }
    );

    return result.modifiedCount ? candidates : [];
  }

  async findPaginated({ filter = {}, sort = { created_At: -1, _id: -1 }, page = 1, pageSize = 10 }) {
    const skip = (page - 1) * pageSize;
    const [data, total] = await Promise.all([
      Ticket.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(pageSize)
        .populate(POPULATE_DETAILS)
        .lean(),
      Ticket.countDocuments(filter)
    ]);
    return { data, total };
  }

  async countIssued() {
    return Ticket.countDocuments({ status: 'confirmed' });
  }

  async existsActiveByDepartureId(departureId) {
    return Boolean(
      await Ticket.exists({
        departureId,
        status: { $in: ['pending_payment', 'confirmed'] }
      })
    );
  }

  async existsAnyByDepartureId(departureId) {
    return Boolean(await Ticket.exists({ departureId }));
  }

  async existsActiveByEventId(eventId) {
    return Boolean(
      await Ticket.exists({
        eventId,
        status: { $in: ['pending_payment', 'confirmed'] }
      })
    );
  }

  async existsAnyByEventId(eventId) {
    return Boolean(await Ticket.exists({ eventId }));
  }

  async findActiveDocumentIdsByDeparture(departureId, documentIds, session) {
    if (!documentIds.length) return [];
    const query = Ticket.find({
      departureId,
      status: { $in: ['pending_payment', 'confirmed'] },
      'participant.documentId': { $in: documentIds }
    }).select('participant.documentId');
    if (session) query.session(session);
    const rows = await query.lean();
    return rows.map((row) => row.participant?.documentId).filter(Boolean);
  }

  async refundConfirmedByOrderId(orderId, cancelledAt = new Date(), session) {
    const candidates = await Ticket.find({
      orderId,
      status: 'confirmed'
    })
      .select('_id departureId')
      .session(session)
      .lean();

    if (!candidates.length) {
      return [];
    }

    const ids = candidates.map((item) => item._id);
    const result = await Ticket.updateMany(
      { _id: { $in: ids }, status: 'confirmed' },
      { $set: { status: 'cancelled', cancelledAt } },
      { session }
    );

    return result.modifiedCount ? candidates : [];
  }
}

module.exports = new TicketRepository();
