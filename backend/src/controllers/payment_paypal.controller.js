const paymentPaypalService = require('../services/payment_paypal.service');

class PaymentPaypalController {
  async pay(req, res) {
    const data = await paymentPaypalService.pay(req.user, req.params.orderId, {
      idempotency: req.idempotency
    });

    res.status(200).json({
      success: true,
      message: 'Pago con PayPal confirmado correctamente',
      data
    });
  }
}

module.exports = new PaymentPaypalController();
