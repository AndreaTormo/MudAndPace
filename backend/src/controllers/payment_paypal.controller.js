const paymentPaypalService = require('../services/payment_paypal.service');
const { sendSuccess } = require('../utils/response');

class PaymentPaypalController {
  async pay(req, res) {
    const data = await paymentPaypalService.pay(req.user, req.params.orderId, {
      idempotency: req.idempotency
    });

    return sendSuccess(res, {
      message: 'Pago con PayPal confirmado correctamente',
      data
    });
  }
}

module.exports = new PaymentPaypalController();
