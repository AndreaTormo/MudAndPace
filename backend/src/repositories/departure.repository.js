const Departure = require('../models/departure.model');

const NOT_DELETED = { deleted_at: null };

const POPULATE = [
  { path: 'event', select: 'name slug startDate endDate status isActive variants' }
];

class DepartureRepository {
  populate(query) {
    return query.populate(POPULATE);
  }

  async findAll(filters = {}) {
    return this.populate(
      Departure.find({ ...NOT_DELETED, ...filters }).sort({ startDatetime: 1, _id: 1 })
    );
  }

  async findById(id, session) {
    const query = Departure.findOne({ _id: id, ...NOT_DELETED });
    if (session) query.session(session);
    return this.populate(query);
  }

  async findByIdIncludingDeleted(id) {
    return Departure.findById(id);
  }

  async findByIdsIncludingDeleted(ids) {
    return Departure.find({ _id: { $in: ids } });
  }

  async findBySlug(slug) {
    return this.populate(Departure.findOne({ slug, ...NOT_DELETED }));
  }

  async findByEventId(eventId) {
    return this.populate(
      Departure.find({ eventId, ...NOT_DELETED }).sort({ startDatetime: 1, _id: 1 })
    );
  }

  async existsBySlug(slug, excludeId) {
    const query = { slug, ...NOT_DELETED };
    if (excludeId) query._id = { $ne: excludeId };
    return Boolean(await Departure.exists(query));
  }

  async create(data) {
    const created = await Departure.create(data);
    return this.findById(created._id);
  }

  async updateById(id, data) {
    return this.populate(
      Departure.findOneAndUpdate({ _id: id, ...NOT_DELETED }, data, {
        new: true,
        runValidators: true
      })
    );
  }

  async setActivation(id, isActive) {
    return this.populate(
      Departure.findOneAndUpdate(
        { _id: id, ...NOT_DELETED },
        { $set: { isActive } },
        { new: true, runValidators: true }
      )
    );
  }

  async reserveTemporarySeats(id, quantity, now = new Date(), session) {
    const query = Departure.findOneAndUpdate(
      {
        _id: id,
        ...NOT_DELETED,
        isActive: true,
        status: 'scheduled',
        startDatetime: { $gt: now },
        $expr: {
          $lte: [
            { $add: ['$bookedParticipants', { $ifNull: ['$reservedParticipants', 0] }, quantity] },
            '$capacity'
          ]
        }
      },
      { $inc: { reservedParticipants: quantity } },
      { new: true, runValidators: true, session }
    );
    return this.populate(query);
  }

  async assignBibNumbers(id, quantity, session) {
    const updated = await Departure.findOneAndUpdate(
      { _id: id, ...NOT_DELETED },
      { $inc: { lastBibNumber: quantity } },
      { new: true, runValidators: true, session, projection: { lastBibNumber: 1 } }
    );
    if (!updated) {
      return null;
    }
    return { first: updated.lastBibNumber - quantity + 1, last: updated.lastBibNumber };
  }

  async confirmReservedSeats(id, quantity, session) {
    const query = Departure.findOneAndUpdate(
      {
        _id: id,
        ...NOT_DELETED,
        isActive: true,
        status: 'scheduled',
        $expr: {
          $and: [
            { $gte: [{ $ifNull: ['$reservedParticipants', 0] }, quantity] },
            { $lte: [{ $add: ['$bookedParticipants', quantity] }, '$capacity'] }
          ]
        }
      },
      [
        {
          $set: {
            bookedParticipants: { $add: ['$bookedParticipants', quantity] },
            reservedParticipants: {
              $subtract: [{ $ifNull: ['$reservedParticipants', 0] }, quantity]
            },
            status: {
              $cond: [
                { $gte: [{ $add: ['$bookedParticipants', quantity] }, '$capacity'] },
                'full',
                '$status'
              ]
            }
          }
        }
      ],
      { new: true, runValidators: true, session }
    );
    return this.populate(query);
  }

  async releaseReservedSeats(id, quantity, session) {
    const query = Departure.findOneAndUpdate(
      {
        _id: id,
        $expr: { $gte: [{ $ifNull: ['$reservedParticipants', 0] }, quantity] }
      },
      [
        {
          $set: {
            reservedParticipants: {
              $subtract: [{ $ifNull: ['$reservedParticipants', 0] }, quantity]
            },
            status: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', 'full'] },
                    { $lt: ['$bookedParticipants', '$capacity'] }
                  ]
                },
                'scheduled',
                '$status'
              ]
            }
          }
        }
      ],
      { new: true, runValidators: true, session }
    );
    return this.populate(query);
  }

  async softDeleteById(id) {
    return this.populate(
      Departure.findOneAndUpdate(
        { _id: id, ...NOT_DELETED },
        { $set: { isActive: false, deleted_at: new Date() } },
        { new: true, runValidators: true }
      )
    );
  }

  async restoreById(id) {
    return this.populate(
      Departure.findOneAndUpdate(
        { _id: id, deleted_at: { $ne: null } },
        { $set: { isActive: false, deleted_at: null } },
        { new: true, runValidators: true }
      )
    );
  }

  async findAllDeleted() {
    return this.populate(
      Departure.find({ deleted_at: { $ne: null } }).sort({ deleted_at: -1 })
    );
  }

  async hardDeleteById(id) {
    return Departure.findOneAndDelete({ _id: id, deleted_at: { $ne: null } });
  }

  async existsByEventId(eventId) {
    return Boolean(await Departure.exists({ eventId }));
  }

  async releaseConfirmedSeats(id, quantity, session) {
    const query = Departure.findOneAndUpdate(
      {
        _id: id,
        $expr: { $gte: [{ $ifNull: ['$bookedParticipants', 0] }, quantity] }
      },
      [
        {
          $set: {
            bookedParticipants: {
              $subtract: [{ $ifNull: ['$bookedParticipants', 0] }, quantity]
            },
            status: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', 'full'] },
                    {
                      $lt: [
                        { $subtract: [{ $ifNull: ['$bookedParticipants', 0] }, quantity] },
                        '$capacity'
                      ]
                    }
                  ]
                },
                'scheduled',
                '$status'
              ]
            }
          }
        }
      ],
      { new: true, runValidators: true, session }
    );
    return this.populate(query);
  }
}

module.exports = new DepartureRepository();
