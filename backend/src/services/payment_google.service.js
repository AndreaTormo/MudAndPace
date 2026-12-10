const checkoutService = require('./checkout.service');
const checkoutGoogleService = require('./checkout_google.service');
const paymentRepository = require('../repositories/payment.repository');
const { normalizeAppError } = require('../utils/appError');
const {
  assertSimulatedPaymentsEnabled,
  simulatedExternalId
} = require('./paymentSimulation.util');

class PaymentGoogleService {
  async createPaymentIntent(actor, rawOrderId) {
    try {
      assertSimulatedPaymentsEnabled();

      const { order, payment } = await checkoutService.getOrderPaymentForNewPayment(
        actor,
        rawOrderId
      );

      await paymentRepository.setMethod(payment._id, 'google_pay', 'google_pay');

      const externalPaymentId = simulatedExternalId('google');
      await checkoutGoogleService.saveDetail(payment._id, {
        orderId: order._id,
        googleTransactionId: externalPaymentId,
        methodType: 'CARD',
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

      const existingDetail = await checkoutGoogleService.findByPaymentId(payment._id);
      const externalPaymentId =
        existingDetail?.googleTransactionId ?? simulatedExternalId('google');

      await checkoutGoogleService.saveDetail(payment._id, {
        orderId: order._id,
        googleTransactionId: externalPaymentId,
        methodType: 'CARD',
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
            provider: 'google_pay',
            method: 'google_pay',
            externalPaymentId
          },
          idempotencyContext
        );

        await checkoutGoogleService.saveDetail(payment._id, {
          orderId: order._id,
          googleTransactionId: externalPaymentId,
          methodType: 'CARD',
          simulation: true,
          status: 'completed'
        });

        return data;
      } catch (error) {
        await checkoutGoogleService.saveDetail(payment._id, {
          orderId: order._id,
          googleTransactionId: externalPaymentId,
          methodType: 'CARD',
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

module.exports = new PaymentGoogleService();
