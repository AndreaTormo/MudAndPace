const orderRepository = require('../repositories/order.repository');
const orderItemRepository = require('../repositories/order.item.repository');
const paymentRepository = require('../repositories/payment.repository');
const ticketRepository = require('../repositories/ticket.repository');
const bookingExpirationService = require('./bookingExpiration.service');
const { normalizeAppError } = require('../utils/appError');
const { validateService } = require('../utils/validation');
const { adminOrderListQuerySchema } = require('../validators/booking.validator');

function paginationMeta(total, page, pageSize) {
  return {
    total,
    page,
    pageSize,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize)
  };
}

class AdminOrderService {
  async listOrders(rawQuery = {}) {
    try {
      const query = validateService(adminOrderListQuerySchema, rawQuery);
      await bookingExpirationService.expireOverdueBookings({ limit: 20 });

      const page = query.page ?? 1;
      const pageSize = query.pageSize ?? 10;
      const sort = { created_At: query.sort === 'asc' ? 1 : -1, _id: -1 };
      const filter = {};
      if (query.status) filter.status = query.status;

      const { data, total } = await orderRepository.findPaginated({ filter, sort, page, pageSize });
      const orderIds = data.map((order) => order._id);
      const items = await orderItemRepository.findByOrderIds(orderIds);
      const productsByOrder = new Map();
      for (const item of items) {
        const key = String(item.orderId);
        const list = productsByOrder.get(key) ?? [];
        const eventName = item.eventId?.name ? `${item.eventId.name} (${item.variantName})` : item.variantName;
        list.push(`${eventName} x${item.quantity}`);
        productsByOrder.set(key, list);
      }

      return {
        data: data.map((order) => ({
          _id: String(order._id),
          user: {
            id: String(order.userId?._id ?? order.userId),
            name: order.userId?.name ?? 'Usuario',
            email: order.userId?.email ?? ''
          },
          products: productsByOrder.get(String(order._id)) ?? [],
          total: order.amount,
          currency: order.currency,
          createdAt: order.created_At,
          status: order.status
        })),
        pagination: paginationMeta(total, page, pageSize)
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async listTickets(rawQuery = {}) {
    try {
      const query = validateService(adminOrderListQuerySchema, rawQuery);
      await bookingExpirationService.expireOverdueBookings({ limit: 20 });

      const page = query.page ?? 1;
      const pageSize = query.pageSize ?? 10;
      const sort = { created_At: query.sort === 'asc' ? 1 : -1, _id: -1 };
      const filter = {};
      if (query.status) filter.status = query.status;
      if (query.search) {
        const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = [
          { code: { $regex: escaped, $options: 'i' } },
          { variantName: { $regex: escaped, $options: 'i' } },
          { 'participant.firstName': { $regex: escaped, $options: 'i' } },
          { 'participant.lastName': { $regex: escaped, $options: 'i' } },
          { 'participant.documentId': { $regex: escaped, $options: 'i' } }
        ];
      }

      const { data, total } = await ticketRepository.findPaginated({ filter, sort, page, pageSize });
      return {
        data: data.map((ticket) => ({
          _id: String(ticket._id),
          code: ticket.code,
          orderId: String(ticket.orderId?._id ?? ticket.orderId),
          bibNumber: ticket.bibNumber ?? null,
          participant: ticket.participant
            ? {
                firstName: ticket.participant.firstName ?? '',
                lastName: ticket.participant.lastName ?? '',
                documentId: ticket.participant.documentId ?? '',
                birthDate: ticket.participant.birthDate ?? null,
                email: ticket.participant.email ?? '',
                phone: ticket.participant.phone ?? ''
              }
            : null,
          user: {
            id: String(ticket.userId?._id ?? ticket.userId),
            name: ticket.userId?.name ?? 'Usuario',
            email: ticket.userId?.email ?? ''
          },
          product: [ticket.eventId?.name, ticket.variantName].filter(Boolean).join(' · ') || 'Salida',
          createdAt: ticket.created_At,
          expiresAt: ticket.expiresAt,
          status: ticket.status
        })),
        pagination: paginationMeta(total, page, pageSize)
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async listPayments(rawQuery = {}) {
    try {
      const query = validateService(adminOrderListQuerySchema, rawQuery);
      await bookingExpirationService.expireOverdueBookings({ limit: 20 });

      const page = query.page ?? 1;
      const pageSize = query.pageSize ?? 10;
      const sort = { created_At: query.sort === 'asc' ? 1 : -1, _id: -1 };
      const filter = {};
      if (query.status) filter.status = query.status;
      if (query.method) {
        filter.$or = [{ method: query.method }, { provider: query.method }];
      }

      const { data, total } = await paymentRepository.findPaginated({ filter, sort, page, pageSize });
      return {
        data: data.map((payment) => ({
          _id: String(payment._id),
          orderId: String(payment.orderId),
          method: payment.method,
          provider: payment.provider ?? payment.method,
          amount: payment.amount,
          currency: payment.currency,
          createdAt: payment.created_At,
          status: payment.status
        })),
        pagination: paginationMeta(total, page, pageSize)
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async summary() {
    try {
      await bookingExpirationService.expireOverdueBookings({ limit: 20 });
      const [orderSummary, ticketsIssued, pendingPayments] = await Promise.all([
        orderRepository.summarize(),
        ticketRepository.countIssued(),
        paymentRepository.countPending()
      ]);

      return {
        totalInvoiced: orderSummary.totalInvoiced,
        orderCount: orderSummary.orderCount,
        ticketsIssued,
        pendingPayments
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }
}

module.exports = new AdminOrderService();
