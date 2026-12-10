const paymentGoogleService = require('../services/payment_google.service');

class PaymentGoogleController {
  async pay(req, res) {
    const data = await paymentGoogleService.pay(req.user, req.params.orderId, {
      idempotency: req.idempotency
    });

    res.status(200).json({
      success: true,
      message: 'Pago con Google Pay confirmado correctamente',
      data
    });
  }
}

module.exports = new PaymentGoogleController();
