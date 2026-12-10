const mongoose = require('mongoose');
const paymentRepository = require('../repositories/payment.repository');
const ticketRepository = require('../repositories/ticket.repository');
const bookingExpirationService = require('./bookingExpiration.service');
const { AppError, normalizeAppError } = require('../utils/appError');
const { validateService } = require('../utils/validation');
const { objectIdSchema } = require('../validators/departure.validator');
const { bookingListQuerySchema } = require('../validators/booking.validator');

function validateId(rawId, message = 'ID de reserva inválido') {
  const parsed = objectIdSchema.safeParse(rawId);
  if (!parsed.success || !mongoose.isValidObjectId(rawId)) {
    throw new AppError(message, 400, 'INVALID_ID');
  }
  return parsed.data;
}

function serializeParticipant(participant) {
  if (!participant) return null;
  return {
    firstName: participant.firstName ?? '',
    lastName: participant.lastName ?? '',
    documentId: participant.documentId ?? '',
    birthDate: participant.birthDate ?? null,
    email: participant.email ?? '',
    phone: participant.phone ?? ''
  };
}

function serializeBooking(ticket, paymentsByOrder = new Map()) {
  const user = ticket.userId && typeof ticket.userId === 'object' ? ticket.userId : null;
  const departure =
    ticket.departureId && typeof ticket.departureId === 'object' ? ticket.departureId : null;
  const event = ticket.eventId && typeof ticket.eventId === 'object' ? ticket.eventId : null;
  const order = ticket.orderId && typeof ticket.orderId === 'object' ? ticket.orderId : null;
  const orderId = String(order?._id ?? ticket.orderId);
  const payment = paymentsByOrder.get(orderId) ?? null;

  return {
    id: String(ticket._id),
    code: ticket.code,
    seatIndex: ticket.seatIndex,
    bibNumber: ticket.bibNumber ?? null,
    participant: serializeParticipant(ticket.participant),
    amount: ticket.amount,
    currency: order?.currency ?? payment?.currency ?? 'EUR',
    status: ticket.status,
    variantName: ticket.variantName ?? null,
    expiresAt: ticket.expiresAt ?? null,
    confirmedAt: ticket.confirmedAt ?? null,
    expiredAt: ticket.expiredAt ?? null,
    cancelledAt: ticket.cancelledAt ?? null,
    created_At: ticket.created_At,
    updated_at: ticket.updated_at,
    orderId,
    orderStatus: order?.status ?? null,
    paymentId: payment ? String(payment._id) : null,
    paymentStatus: payment?.status ?? null,
    paymentMethod: payment?.method ?? null,
    user: user
      ? { id: String(user._id), name: user.name, email: user.email }
      : { id: String(ticket.userId), name: null, email: null },
    event: event
      ? { id: String(event._id), name: event.name, slug: event.slug }
      : null,
    departure: departure
      ? {
          id: String(departure._id),
          slug: departure.slug,
          startDatetime: departure.startDatetime,
          endDatetime: departure.endDatetime,
          price: departure.price,
          status: departure.status
        }
      : null
  };
}

function paginationMeta(total, page, pageSize) {
  return {
    total,
    page,
    pageSize,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize)
  };
}

class BookingService {
  async getMyBookings(rawUserId, rawQuery = {}) {
    try {
      const userId = validateId(rawUserId, 'ID de usuario inválido');
      const query = validateService(bookingListQuerySchema, rawQuery);
      await bookingExpirationService.expireOverdueBookings({ limit: 20 });

      const page = query.page ?? 1;
      const pageSize = query.pageSize ?? 10;
      const sort = { created_At: query.sort === 'asc' ? 1 : -1, _id: -1 };
      const filter = { userId };
      if (query.status) filter.status = query.status;

      const { data, total } = await ticketRepository.findPaginated({
        filter,
        sort,
        page,
        pageSize
      });

      const orderIds = [...new Set(data.map((item) => item.orderId?._id ?? item.orderId))];
      const payments = await paymentRepository.findByOrderIds(orderIds);
      const paymentsByOrder = new Map(payments.map((p) => [String(p.orderId), p]));

      return {
        data: data.map((item) => serializeBooking(item, paymentsByOrder)),
        pagination: paginationMeta(total, page, pageSize)
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async getById(rawId, actor) {
    try {
      const id = validateId(rawId);
      const ticket = await ticketRepository.findByIdWithDetails(id);
      if (!ticket) {
        throw new AppError('Reserva no encontrada', 404, 'BOOKING_NOT_FOUND');
      }

      const ownerId = String(ticket.userId?._id ?? ticket.userId);
      if (actor.role !== 'ADMIN' && ownerId !== String(actor.id)) {
        throw new AppError('No tienes permiso para ver esta reserva', 403, 'FORBIDDEN');
      }

      const orderId = ticket.orderId?._id ?? ticket.orderId;
      const payment = await paymentRepository.findByOrderId(orderId);
      const paymentsByOrder = payment ? new Map([[String(orderId), payment]]) : new Map();

      return serializeBooking(ticket, paymentsByOrder);
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async getAdminBookings(rawQuery = {}) {
    try {
      const query = validateService(bookingListQuerySchema, rawQuery);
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

      const { data, total } = await ticketRepository.findPaginated({
        filter,
        sort,
        page,
        pageSize
      });

      const orderIds = [...new Set(data.map((item) => item.orderId?._id ?? item.orderId))];
      const payments = await paymentRepository.findByOrderIds(orderIds);
      const paymentsByOrder = new Map(payments.map((p) => [String(p.orderId), p]));

      return {
        data: data.map((item) => serializeBooking(item, paymentsByOrder)),
        pagination: paginationMeta(total, page, pageSize)
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }
}

module.exports = new BookingService();
