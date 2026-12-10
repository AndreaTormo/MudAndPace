const bookingService = require('../services/booking.service');
const bookingExpirationService = require('../services/bookingExpiration.service');
const adminOrderService = require('../services/adminOrder.service');
const checkoutService = require('../services/checkout.service');

class BookingController {
  async listMine(req, res) {
    const { data, pagination } = await bookingService.getMyBookings(req.user.id, req.query);
    res.json({ success: true, message: 'Reservas obtenidas correctamente', data, pagination });
  }

  async getById(req, res) {
    const data = await bookingService.getById(req.params.id, req.user);
    res.json({ success: true, message: 'Reserva obtenida correctamente', data });
  }

  async listAdmin(req, res) {
    const { data, pagination } = await bookingService.getAdminBookings(req.query);
    res.json({ success: true, message: 'Reservas obtenidas correctamente', data, pagination });
  }

  async expireOverdue(req, res) {
    const data = await bookingExpirationService.expireOverdueBookings();
    res.json({ success: true, message: 'Barrido de expiración ejecutado', data });
  }

  async listAdminOrders(req, res) {
    const { data, pagination } = await adminOrderService.listOrders(req.query);
    res.json({ success: true, message: 'Pedidos obtenidos correctamente', data, pagination });
  }

  async listAdminTickets(req, res) {
    const { data, pagination } = await adminOrderService.listTickets(req.query);
    res.json({ success: true, message: 'Tickets obtenidos correctamente', data, pagination });
  }

  async listAdminPayments(req, res) {
    const { data, pagination } = await adminOrderService.listPayments(req.query);
    res.json({ success: true, message: 'Pagos obtenidos correctamente', data, pagination });
  }

  async adminSummary(req, res) {
    const data = await adminOrderService.summary();
    res.json({ success: true, message: 'Resumen obtenido correctamente', data });
  }

  async cancelAdminOrder(req, res) {
    const data = await checkoutService.cancelPendingOrder(req.user, req.params.orderId, {
      reason: 'CANCELLED_BY_ADMIN'
    });
    res.json({ success: true, message: 'Reserva cancelada y plazas liberadas correctamente', data });
  }
}

module.exports = new BookingController();
