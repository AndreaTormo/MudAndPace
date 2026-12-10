const paymentStripeService = require('../services/payment_stripe.service');

class PaymentStripeController {
  async createIntent(req, res) {
    const data = await paymentStripeService.createPaymentIntent(req.user, req.params.orderId);
    res.status(200).json({
      success: true,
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

    res.status(200).json({
      success: true,
      message: 'Pago confirmado correctamente',
      data
    });
  }

  async stripeWebhook(req, res) {
    const signature = req.get('Stripe-Signature');
    const data = await paymentStripeService.handleStripeWebhook(req.body, signature);
    res.status(200).json({ success: true, data });
  }
}

module.exports = new PaymentStripeController();
