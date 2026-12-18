const checkoutService = require('../services/checkout.service');
const { sendSuccess } = require('../utils/response');

class CheckoutController {
  async create(req, res) {
    const context = {
      statusCode: 201,
      message: 'Checkout completado correctamente',
      expectedVersion: req.idempotency?.expectedVersion,
      idempotency: req.idempotency
    };

    const data = await checkoutService.checkout(req.user.id, req.body, context);
    return sendSuccess(res, { status: 201, message: context.message, data });
  }

  async cancel(req, res) {
    const data = await checkoutService.cancelPendingOrder(req.user, req.params.orderId);
    return sendSuccess(res, {
      message: 'Reserva cancelada y plazas liberadas correctamente',
      data
    });
  }
}

module.exports = new CheckoutController();
