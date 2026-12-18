const paymentStripeService = require('../services/payment_stripe.service');
const { sendSuccess } = require('../utils/response');

class PaymentStripeController {
  async createIntent(req, res) {
    const data = await paymentStripeService.createPaymentIntent(req.user, req.params.orderId);
    return sendSuccess(res, {
      message: 'PaymentIntent listo para el pago',
      data
    });
  }

  async confirmOrder(req, res) {
    const context = {
      idempotency: req.idempotency
    };

    const data = await paymentStripeService.confirmPayment(
      req.user,
      req.params.orderId,
      context
    );

    return sendSuccess(res, {
      message: 'Pago confirmado correctamente',
      data
    });
  }

  async stripeWebhook(req, res) {
    const signature = req.get('Stripe-Signature');
    const data = await paymentStripeService.handleStripeWebhook(req.body, signature);
    return sendSuccess(res, { message: 'Webhook recibido correctamente', data });
  }
}

module.exports = new PaymentStripeController();
