const checkoutService = require('../services/checkout.service');
const paymentStripeService = require('../services/payment_stripe.service');

class CheckoutController {
  async create(req, res) {
    const context = {
      statusCode: 201,
      message: 'Checkout completado correctamente',
      expectedVersion: req.idempotency?.expectedVersion,
      idempotency: req.idempotency
    };

    const data = await checkoutService.checkout(req.user.id, req.body, context);
    res.status(201).json({ success: true, message: context.message, data });
  }

  async confirm(req, res) {
    const data = await paymentStripeService.confirmPayment(req.user, req.body.orderId, {
      idempotency: req.idempotency
    });

    res.status(200).json({
      success: true,
      message: 'Pago confirmado correctamente',
      data
    });
  }

  async cancel(req, res) {
    const data = await checkoutService.cancelPendingOrder(req.user, req.params.orderId);
    res.status(200).json({
      success: true,
      message: 'Reserva cancelada y plazas liberadas correctamente',
      data
    });
  }
}

module.exports = new CheckoutController();
