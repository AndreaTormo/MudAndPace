const paymentGoogleService = require('../services/payment_google.service');
const { sendSuccess } = require('../utils/response');

class PaymentGoogleController {
  async pay(req, res) {
    const data = await paymentGoogleService.pay(req.user, req.params.orderId, {
      idempotency: req.idempotency
    });

    return sendSuccess(res, {
      message: 'Pago con Google Pay confirmado correctamente',
      data
    });
  }
}

module.exports = new PaymentGoogleController();
