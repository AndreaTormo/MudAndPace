const Cart = require('../../models/cart.model');
const IdempotencyKey = require('../../models/idempotency.key.model');
const Departure = require('../../models/departure.model');
const Ticket = require('../../models/ticket.model');

async function ensureCartVersions() {
  await Cart.updateMany({ version: { $exists: false } }, { $set: { version: 0 } });
  await Cart.updateMany(
    { status: { $exists: false } },
    { $set: { status: 'active', orderId: null, processedAt: null } }
  );
}

async function ensureIdempotencyScopeIndexes() {
  try {
    await IdempotencyKey.collection.dropIndex('user_id_1_key_1');
  } catch (error) {
    if (error?.codeName !== 'IndexNotFound' && error?.code !== 27) throw error;
  }
  await IdempotencyKey.syncIndexes();
}

async function ensureDepartureReservedParticipants() {
  await Departure.updateMany(
    { reservedParticipants: { $exists: false } },
    { $set: { reservedParticipants: 0 } }
  );
}

async function ensureDepartureLastBibNumber() {
  await Departure.updateMany(
    { lastBibNumber: { $exists: false } },
    [{ $set: { lastBibNumber: { $ifNull: ['$bookedParticipants', 0] } } }]
  );
}

async function ensureLegacyTicketsMigrated() {
  const fallbackExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await Ticket.updateMany(
    { status: 'pending' },
    { $set: { status: 'pending_payment', expiresAt: fallbackExpiresAt } }
  );
  await Ticket.updateMany(
    { status: 'issued' },
    { $set: { status: 'confirmed', confirmedAt: new Date() } }
  );
  await Ticket.updateMany(
    { expiresAt: { $exists: false } },
    { $set: { expiresAt: fallbackExpiresAt } }
  );
}

async function runMigrations() {
  await ensureCartVersions();
  await ensureIdempotencyScopeIndexes();
  await ensureDepartureReservedParticipants();
  await ensureDepartureLastBibNumber();
  await ensureLegacyTicketsMigrated();
}

module.exports = { runMigrations };
