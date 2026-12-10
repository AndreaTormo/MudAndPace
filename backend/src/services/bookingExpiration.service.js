const Stripe = require('stripe');
const departureRepository = require('../repositories/departure.repository');
const orderRepository = require('../repositories/order.repository');
const paymentRepository = require('../repositories/payment.repository');
const ticketRepository = require('../repositories/ticket.repository');
const { runTransactionWithRetry } = require('../utils/transaction.util');
const { normalizeAppError } = require('../utils/appError');

const DEFAULT_SWEEP_MS = 60 * 1000;
let workerTimer = null;

async function cancelStripeIntentBestEffort(externalPaymentId) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey || !externalPaymentId || !String(externalPaymentId).startsWith('pi_')) {
    return;
  }
  try {
    const stripe = new Stripe(secretKey);
    await stripe.paymentIntents.cancel(externalPaymentId, {
      cancellation_reason: 'abandoned'
    });
  } catch (error) {
    // Ignore if already canceled, succeeded, or unreachable during sweep
  }
}

function groupCountByDeparture(tickets) {
  const counts = new Map();
  for (const ticket of tickets) {
    const depId = String(ticket.departureId);
    counts.set(depId, (counts.get(depId) ?? 0) + 1);
  }
  return counts;
}

class BookingExpirationService {
  async expireOrder(orderId, now = new Date()) {
    let stripeIntentToCancel = null;

    const result = await runTransactionWithRetry(async (session) => {
      const expiredTickets = await ticketRepository.expireByOrderId(orderId, now, session);
      if (!expiredTickets.length) {
        return { expiredOrders: 0, expiredTickets: 0 };
      }

      await orderRepository.markCancelled(orderId, session);
      const payment = await paymentRepository.findByOrderId(orderId, session);
      if (payment) {
        if (payment.externalPaymentId && (payment.provider === 'stripe' || payment.method === 'stripe')) {
          stripeIntentToCancel = payment.externalPaymentId;
        }
        await paymentRepository.markFailed(payment._id, 'BOOKING_EXPIRED', {}, session);
      }

      const byDeparture = groupCountByDeparture(expiredTickets);
      for (const [departureId, count] of byDeparture.entries()) {
        await departureRepository.releaseReservedSeats(departureId, count, session);
      }

      return { expiredOrders: 1, expiredTickets: expiredTickets.length };
    });

    if (result.expiredOrders > 0 && stripeIntentToCancel) {
      await cancelStripeIntentBestEffort(stripeIntentToCancel);
    }

    return result;
  }

  async expireOverdueBookings({ limit = 50, orderId = null } = {}) {
    try {
      const now = new Date();
      const orderIds = await ticketRepository.findOverdueOrderIds(now, limit, orderId);
      let expiredOrders = 0;
      let expiredTickets = 0;

      for (const targetOrderId of orderIds) {
        const result = await this.expireOrder(targetOrderId, now);
        expiredOrders += result.expiredOrders;
        expiredTickets += result.expiredTickets;
      }

      return { expiredOrders, expiredTickets };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  cancelStripeIntentBestEffort(externalPaymentId) {
    return cancelStripeIntentBestEffort(externalPaymentId);
  }

  startWorker(intervalMs) {
    if (workerTimer) return workerTimer;
    const rawInterval = Number(intervalMs ?? process.env.BOOKING_EXPIRATION_SWEEP_MS);
    const delay = Number.isFinite(rawInterval) && rawInterval > 0 ? rawInterval : DEFAULT_SWEEP_MS;

    workerTimer = setInterval(() => {
      this.expireOverdueBookings().catch((error) => {
        console.error('Error en el barrido de reservas expiradas:', error?.message || error);
      });
    }, delay);

    if (typeof workerTimer.unref === 'function') {
      workerTimer.unref();
    }
    return workerTimer;
  }
}

module.exports = new BookingExpirationService();
