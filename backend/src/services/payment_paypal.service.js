const checkoutService = require('./checkout.service');
const checkoutPaypalService = require('./checkout_paypal.service');
const paymentRepository = require('../repositories/payment.repository');
const { normalizeAppError } = require('../utils/appError');
const {
  assertSimulatedPaymentsEnabled,
  simulatedExternalId
} = require('./paymentSimulation.util');

class PaymentPaypalService {
  async createPaymentIntent(actor, rawOrderId) {
    try {
      assertSimulatedPaymentsEnabled();

      const { order, payment } = await checkoutService.getOrderPaymentForNewPayment(
        actor,
        rawOrderId
      );

      await paymentRepository.setMethod(payment._id, 'paypal', 'paypal');

      const externalPaymentId = simulatedExternalId('paypal');
      await checkoutPaypalService.saveDetail(payment._id, {
        orderId: order._id,
        paypalOrderId: externalPaymentId,
        payerEmail: actor.email ?? null,
        simulation: true,
        status: 'created'
      });

      return {
        externalPaymentId,
        paymentId: String(payment._id),
        orderId: String(order._id),
        amount: order.amount,
        currency: order.currency,
        status: 'created'
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async confirmPayment(actor, rawOrderId, context = {}) {
    try {
      assertSimulatedPaymentsEnabled();

      const { order, payment } = await checkoutService.getOrderPaymentForNewPayment(
        actor,
        rawOrderId
      );

      const existingDetail = await checkoutPaypalService.findByPaymentId(payment._id);
      const externalPaymentId =
        existingDetail?.paypalOrderId ?? simulatedExternalId('paypal');

      await checkoutPaypalService.saveDetail(payment._id, {
        orderId: order._id,
        paypalOrderId: externalPaymentId,
        payerEmail: actor.email ?? null,
        simulation: true,
        status: 'created'
      });

      const idempotencyContext = context?.idempotency
        ? { ...context.idempotency, message: 'Pago confirmado correctamente' }
        : null;

      try {
        const data = await checkoutService.confirmPayment(
          String(payment._id),
          actor,
          {
            provider: 'paypal',
            method: 'paypal',
            externalPaymentId
          },
          idempotencyContext
        );

        await checkoutPaypalService.saveDetail(payment._id, {
          orderId: order._id,
          paypalOrderId: externalPaymentId,
          payerEmail: actor.email ?? null,
          simulation: true,
          status: 'completed'
        });

        return data;
      } catch (error) {
        await checkoutPaypalService.saveDetail(payment._id, {
          orderId: order._id,
          paypalOrderId: externalPaymentId,
          payerEmail: actor.email ?? null,
          simulation: true,
          status: 'failed'
        });
        throw error;
      }
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async pay(actor, rawOrderId, context = {}) {
    await this.createPaymentIntent(actor, rawOrderId);
    return this.confirmPayment(actor, rawOrderId, context);
  }
}

module.exports = new PaymentPaypalService();
