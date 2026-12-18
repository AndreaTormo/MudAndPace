const cartService = require('../services/cart.service');
const { sendSuccess } = require('../utils/response');

function contextFor(req, statusCode, message) {
  return {
    statusCode,
    message,
    expectedVersion: req.idempotency?.expectedVersion,
    idempotency: req.idempotency
  };
}

function send(res, context, data) {
  return sendSuccess(res, { status: context.statusCode, message: context.message, data });
}

class CartController {
  async get(req, res) {
    const data = await cartService.get(req.user.id);
    return sendSuccess(res, { message: 'Carrito obtenido correctamente', data });
  }

  async addItem(req, res) {
    const context = contextFor(req, 201, 'Producto añadido al carrito');
    const data = await cartService.addItem(req.user.id, req.body.departureId, context);
    send(res, context, data);
  }

  async updateItem(req, res) {
    const context = contextFor(req, 200, 'Cantidad actualizada correctamente');
    const data = await cartService.setItemQuantity(req.user.id, req.params.itemId, req.body.quantity, context);
    send(res, context, data);
  }

  async removeItem(req, res) {
    const context = contextFor(req, 200, 'Producto eliminado del carrito');
    const data = await cartService.removeItem(req.user.id, req.params.itemId, context);
    send(res, context, data);
  }

  async clear(req, res) {
    const context = contextFor(req, 200, 'Carrito vaciado correctamente');
    const data = await cartService.clear(req.user.id, context);
    send(res, context, data);
  }
}

module.exports = new CartController();
