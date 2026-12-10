const crypto = require('crypto');
const mongoose = require('mongoose');
const cartRepository = require('../repositories/cart.repository');
const cartItemRepository = require('../repositories/cartItem.repository');
const departureRepository = require('../repositories/departure.repository');
const idempotencyKeyRepository = require('../repositories/idempotencyKey.repository');
const orderRepository = require('../repositories/order.repository');
const orderItemRepository = require('../repositories/order.item.repository');
const paymentRepository = require('../repositories/payment.repository');
const ticketRepository = require('../repositories/ticket.repository');
const userRepository = require('../repositories/user.repository');
const bookingExpirationService = require('./bookingExpiration.service');
const { runTransactionWithRetry } = require('../utils/transaction.util');
const { AppError, normalizeAppError } = require('../utils/appError');
const { validateService } = require('../utils/validation');
const { objectIdSchema } = require('../validators/departure.validator');
const { checkoutSchema } = require('../validators/checkout.validator');
const { resolveVariantName } = require('../utils/variant.util');

const DEFAULT_BOOKING_EXPIRATION_MINUTES = 15;

function getBookingExpirationMs() {
  const raw = Number(process.env.BOOKING_EXPIRATION_MINUTES);
  const minutes = Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_BOOKING_EXPIRATION_MINUTES;
  return minutes * 60 * 1000;
}

function validateId(rawId, message = 'ID inválido') {
  const parsed = objectIdSchema.safeParse(rawId);
  if (!parsed.success || !mongoose.isValidObjectId(rawId)) {
    throw new AppError(message, 400, 'INVALID_ID');
  }
  return parsed.data;
}

function validateUserId(rawId) {
  return validateId(rawId, 'ID de usuario inválido');
}

function requireExpectedVersion(context) {
  const expectedVersion = context?.expectedVersion;
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
    throw new AppError('Datos de entrada inválidos', 400, 'VALIDATION_ERROR', [
      { path: 'X-Expected-Version', message: 'Debe ser un entero mayor o igual que 0' }
    ]);
  }
  return expectedVersion;
}

function assertCartVersion(cart, expectedVersion) {
  if (!cart || cart.version !== expectedVersion) {
    throw new AppError(
      'El carrito ha cambiado en otra pestaña o dispositivo',
      409,
      'CART_VERSION_CONFLICT'
    );
  }
}

function assertActiveCart(cart) {
  if (!cart || cart.status !== 'active') {
    throw new AppError('El carrito ya no está activo', 409, 'CART_NOT_ACTIVE');
  }
}

function assertActiveUser(user) {
  if (!user || !user.isActive || user.deleted_at || user.status !== 'active') {
    throw new AppError('La cuenta de usuario no está activa', 403, 'USER_NOT_ACTIVE');
  }
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function buildTicketCode(orderId, departureId, seatIndex) {
  const digest = crypto.randomBytes(4).toString('hex').toUpperCase();
  const orderPart = String(orderId).slice(-6).toUpperCase();
  const depPart = String(departureId).slice(-4).toUpperCase();
  return `MP-${orderPart}-${depPart}-${String(seatIndex).padStart(2, '0')}-${digest}`;
}

function serializeOrder(order) {
  return {
    id: String(order._id),
    userId: String(order.userId),
    cartId: String(order.cartId),
    amount: order.amount,
    currency: order.currency,
    status: order.status,
    created_At: order.created_At,
    updated_at: order.updated_at
  };
}

function serializeOrderItem(item) {
  return {
    id: String(item._id),
    orderId: String(item.orderId),
    departureId: String(item.departureId),
    eventId: String(item.eventId),
    variantName: item.variantName,
    price: item.price,
    quantity: item.quantity,
    total: item.total,
    created_At: item.created_At,
    updated_at: item.updated_at
  };
}

function serializePayment(payment) {
  return {
    id: String(payment._id),
    orderId: String(payment.orderId),
    userId: String(payment.userId),
    amount: payment.amount,
    currency: payment.currency,
    method: payment.method,
    provider: payment.provider ?? payment.method,
    externalPaymentId: payment.externalPaymentId ?? null,
    status: payment.status,
    paidAt: payment.paidAt ?? null,
    failedAt: payment.failedAt ?? null,
    failureReason: payment.failureReason ?? null,
    created_At: payment.created_At,
    updated_at: payment.updated_at
  };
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

function serializeTicket(ticket) {
  return {
    id: String(ticket._id),
    orderId: String(ticket.orderId),
    orderItemId: String(ticket.orderItemId),
    departureId: String(ticket.departureId),
    eventId: ticket.eventId ? String(ticket.eventId) : null,
    variantName: ticket.variantName ?? null,
    userId: String(ticket.userId),
    code: ticket.code,
    seatIndex: ticket.seatIndex,
    bibNumber: ticket.bibNumber ?? null,
    participant: serializeParticipant(ticket.participant),
    amount: ticket.amount,
    status: ticket.status,
    expiresAt: ticket.expiresAt ?? null,
    confirmedAt: ticket.confirmedAt ?? null,
    expiredAt: ticket.expiredAt ?? null,
    cancelledAt: ticket.cancelledAt ?? null,
    created_At: ticket.created_At,
    updated_at: ticket.updated_at
  };
}

class CheckoutService {
  async checkout(rawUserId, rawPayload, context) {
    try {
      const payload = validateService(checkoutSchema, rawPayload ?? {});
      const userId = validateUserId(rawUserId);
      const expectedVersion = requireExpectedVersion(context);
      if (payload.method && payload.method !== 'stripe') {
        throw new AppError('Método de pago no soportado', 400, 'PAYMENT_METHOD_NOT_SUPPORTED');
      }
      const method = 'stripe';

      return await runTransactionWithRetry(async (session) => {
        const user = await userRepository.findById(userId, session);
        assertActiveUser(user);

        const cart = await cartRepository.getOrCreateByUserId(userId, session);
        assertCartVersion(cart, expectedVersion);
        assertActiveCart(cart);

        const cartItems = await cartItemRepository.findByCartWithDetails(cart._id, session);
        if (!cartItems.length) {
          throw new AppError('El carrito está vacío', 409, 'CART_EMPTY');
        }

        const participantsByDeparture = new Map();
        for (const participant of payload.participants) {
          const list = participantsByDeparture.get(participant.departureId) ?? [];
          list.push(participant);
          participantsByDeparture.set(participant.departureId, list);
        }

        const cartDepartureIds = new Set(
          cartItems.map((item) => String(item.departure_id?._id ?? item.departure_id))
        );
        for (const departureId of participantsByDeparture.keys()) {
          if (!cartDepartureIds.has(departureId)) {
            throw new AppError(
              'Hay participantes asignados a una salida que no está en el carrito',
              400,
              'VALIDATION_ERROR',
              [{ path: 'participants', message: 'Salida no perteneciente al carrito' }]
            );
          }
        }

        const now = new Date();
        const expiresAt = new Date(now.getTime() + getBookingExpirationMs());
        const preparedItems = [];
        let amount = 0;

        for (const item of cartItems) {
          const departureId = String(item.departure_id?._id ?? item.departure_id);
          const quantity = Number(item.quantity);
          if (!Number.isInteger(quantity) || quantity < 1) {
            throw new AppError('Cantidad de participantes inválida', 400, 'VALIDATION_ERROR');
          }

          const participants = participantsByDeparture.get(departureId) ?? [];
          if (participants.length !== quantity) {
            throw new AppError(
              'Debes indicar los datos de cada participante',
              400,
              'VALIDATION_ERROR',
              [
                {
                  path: 'participants',
                  message: `La salida requiere ${quantity} participante(s) y se han recibido ${participants.length}`
                }
              ]
            );
          }

          const seenDocs = new Set();
          for (const participant of participants) {
            if (seenDocs.has(participant.documentId)) {
              throw new AppError(
                'No puedes inscribir el mismo documento dos veces en la misma salida',
                409,
                'DUPLICATE_PARTICIPANT_DOCUMENT'
              );
            }
            seenDocs.add(participant.documentId);
          }

          const existingDocs = await ticketRepository.findActiveDocumentIdsByDeparture(
            departureId,
            [...seenDocs],
            session
          );
          if (existingDocs.length > 0) {
            throw new AppError(
              `El documento ${existingDocs[0]} ya tiene una reserva activa en esta salida`,
              409,
              'DUPLICATE_PARTICIPANT_DOCUMENT'
            );
          }

          const departure = await departureRepository.findById(departureId, session);
          if (!departure) {
            throw new AppError('Salida no encontrada', 404, 'DEPARTURE_NOT_FOUND');
          }

          const event = departure.event;
          if (event && (event.status !== 'published' || !event.isActive || event.deleted_at)) {
            throw new AppError('La salida no está disponible', 409, 'DEPARTURE_NOT_AVAILABLE');
          }

          if (
            !departure.isActive ||
            departure.status !== 'scheduled' ||
            new Date(departure.startDatetime).getTime() <= now.getTime()
          ) {
            throw new AppError('La salida no está disponible', 409, 'DEPARTURE_NOT_AVAILABLE');
          }

          const reserved = await departureRepository.reserveTemporarySeats(
            departureId,
            quantity,
            now,
            session
          );
          if (!reserved) {
            throw new AppError('No hay suficientes plazas disponibles', 409, 'INSUFFICIENT_STOCK');
          }

          const bibRange = await departureRepository.assignBibNumbers(departureId, quantity, session);
          if (!bibRange) {
            throw new AppError('La salida no está disponible', 409, 'DEPARTURE_NOT_AVAILABLE');
          }

          const variantName = resolveVariantName(departure, event);
          if (!variantName) {
            throw new AppError(
              'No se pudo identificar la modalidad de la salida',
              409,
              'DEPARTURE_VARIANT_NOT_FOUND'
            );
          }

          const price = Number(departure.price);
          const total = roundMoney(price * quantity);
          amount = roundMoney(amount + total);
          preparedItems.push({
            departureId,
            eventId: String(event?._id ?? departure.eventId),
            variantName,
            price,
            quantity,
            total,
            participants,
            firstBibNumber: bibRange.first
          });
        }

        const order = await orderRepository.create(
          {
            userId,
            cartId: cart._id,
            amount,
            currency: 'EUR',
            status: 'pending'
          },
          session
        );

        const orderItems = await orderItemRepository.createMany(
          preparedItems.map(({ participants, firstBibNumber, ...item }) => ({
            orderId: order._id,
            ...item
          })),
          session
        );

        const payment = await paymentRepository.create(
          {
            orderId: order._id,
            userId,
            amount,
            currency: 'EUR',
            method,
            provider: method,
            status: 'pending'
          },
          session
        );

        const orderItemsByDeparture = new Map(
          orderItems.map((orderItem) => [String(orderItem.departureId), orderItem])
        );
        const ticketDocs = [];
        for (const prepared of preparedItems) {
          const orderItem = orderItemsByDeparture.get(prepared.departureId);
          if (!orderItem) {
            throw new AppError('No se pudo generar el pedido de la salida', 500, 'ORDER_ITEM_MISSING');
          }

          prepared.participants.forEach((participant, index) => {
            const seatIndex = index + 1;
            ticketDocs.push({
              orderId: order._id,
              orderItemId: orderItem._id,
              departureId: orderItem.departureId,
              eventId: orderItem.eventId,
              variantName: orderItem.variantName,
              userId,
              code: buildTicketCode(order._id, orderItem.departureId, seatIndex),
              seatIndex,
              bibNumber: prepared.firstBibNumber + index,
              participant: {
                firstName: participant.firstName,
                lastName: participant.lastName,
                documentId: participant.documentId,
                birthDate: participant.birthDate ? new Date(participant.birthDate) : null,
                email: participant.email ?? '',
                phone: participant.phone ?? ''
              },
              amount: orderItem.price,
              status: 'pending_payment',
              expiresAt
            });
          });
        }
        const tickets = await ticketRepository.createMany(ticketDocs, session);

        const processedCart = await cartRepository.markProcessed(
          cart._id,
          expectedVersion,
          order._id,
          session
        );
        if (!processedCart) {
          throw new AppError(
            'El carrito ha cambiado en otra pestaña o dispositivo',
            409,
            'CART_VERSION_CONFLICT'
          );
        }

        await cartItemRepository.clearByCart(cart._id, session);

        const serializedTickets = tickets.map(serializeTicket);
        const data = {
          order: serializeOrder(order),
          items: orderItems.map(serializeOrderItem),
          payment: serializePayment(payment),
          tickets: serializedTickets,
          bookings: serializedTickets,
          expiresAt: expiresAt.toISOString(),
          cart: {
            id: String(processedCart._id),
            status: processedCart.status,
            version: processedCart.version,
            orderId: String(processedCart.orderId),
            processedAt: processedCart.processedAt,
            total: processedCart.total,
            total_items: processedCart.total_items
          }
        };

        const body = {
          success: true,
          message: 'Checkout completado correctamente',
          data
        };

        if (context?.idempotency?.key) {
          await idempotencyKeyRepository.createCompleted(
            {
              key: context.idempotency.key,
              user_id: userId,
              scope: context.idempotency.scope ?? 'checkout',
              method: context.idempotency.method,
              path: context.idempotency.path,
              requestHash: context.idempotency.requestHash,
              statusCode: 201,
              response: body,
              resultVersion: processedCart.version
            },
            session
          );
        }

        return data;
      });
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async confirmPayment(paymentId, actor = null, metadata = {}, idempotencyContext = null) {
    const existingPayment = await paymentRepository.findById(paymentId);
    if (!existingPayment) {
      throw new AppError('Pago no encontrado', 404, 'PAYMENT_NOT_FOUND');
    }

    if (actor && (actor.role !== 'USER' || String(existingPayment.userId) !== String(actor.id))) {
      throw new AppError('Solo el usuario propietario puede confirmar este pago', 403, 'FORBIDDEN');
    }

    if (existingPayment.status === 'pending') {
      await bookingExpirationService.expireOverdueBookings({
        orderId: existingPayment.orderId,
        limit: 1
      });
    }

    return runTransactionWithRetry(async (session) => {
      const payment = await paymentRepository.findById(paymentId, session);
      if (!payment) {
        throw new AppError('Pago no encontrado', 404, 'PAYMENT_NOT_FOUND');
      }

      if (actor && (actor.role !== 'USER' || String(payment.userId) !== String(actor.id))) {
        throw new AppError('Solo el usuario propietario puede confirmar este pago', 403, 'FORBIDDEN');
      }

      if (payment.status === 'paid') {
        const [order, tickets] = await Promise.all([
          orderRepository.findById(payment.orderId, session),
          ticketRepository.findByOrderId(payment.orderId, session)
        ]);
        const data = {
          payment: serializePayment(payment),
          order: order ? serializeOrder(order) : null,
          tickets: tickets.map(serializeTicket),
          bookings: tickets.map(serializeTicket),
          idempotent: true
        };
        await this.persistIdempotency(idempotencyContext, payment.userId, 200, data, session);
        return data;
      }

      if (payment.status !== 'pending') {
        throw new AppError(
          'El pago ya no puede confirmarse porque fue cancelado o expiró',
          409,
          'PAYMENT_NOT_CONFIRMABLE'
        );
      }

      const now = new Date();
      const tickets = await ticketRepository.findByOrderId(payment.orderId, session);
      if (!tickets.length) {
        throw new AppError('No hay reservas asociadas al pago', 404, 'BOOKING_NOT_FOUND');
      }

      const hasExpired = tickets.some(
        (ticket) =>
          ticket.status === 'expired' ||
          (ticket.status === 'pending_payment' && new Date(ticket.expiresAt).getTime() < now.getTime())
      );
      if (hasExpired) {
        throw new AppError('La reserva ha expirado por superar el tiempo límite', 409, 'BOOKING_EXPIRED');
      }

      const hasNonPending = tickets.some((ticket) => ticket.status !== 'pending_payment');
      if (hasNonPending) {
        throw new AppError('La reserva ya no está pendiente de pago', 409, 'PAYMENT_NOT_CONFIRMABLE');
      }

      const updatedPayment = await paymentRepository.markPaid(
        payment._id,
        {
          paidAt: now,
          provider: metadata.provider ?? payment.provider,
          method: metadata.method ?? payment.method,
          externalPaymentId: metadata.externalPaymentId ?? payment.externalPaymentId,
          lastWebhookEventId: metadata.lastWebhookEventId ?? payment.lastWebhookEventId
        },
        session
      );
      if (!updatedPayment) {
        throw new AppError('El pago ya fue procesado', 409, 'PAYMENT_NOT_CONFIRMABLE');
      }

      const updatedOrder = await orderRepository.markPaid(payment.orderId, session);
      if (!updatedOrder) {
        throw new AppError('El pedido ya no está pendiente', 409, 'PAYMENT_NOT_CONFIRMABLE');
      }

      const orderItems = await orderItemRepository.findByOrderId(payment.orderId, session);
      for (const item of orderItems) {
        const confirmedDeparture = await departureRepository.confirmReservedSeats(
          item.departureId,
          item.quantity,
          session
        );
        if (!confirmedDeparture) {
          throw new AppError(
            'No se pudieron confirmar las plazas reservadas de la salida',
            409,
            'INSUFFICIENT_STOCK'
          );
        }
      }

      await ticketRepository.confirmByOrderId(payment.orderId, now, session);
      const confirmedTickets = await ticketRepository.findByOrderId(payment.orderId, session);

      const serialized = confirmedTickets.map(serializeTicket);
      const data = {
        payment: serializePayment(updatedPayment),
        order: serializeOrder(updatedOrder),
        tickets: serialized,
        bookings: serialized,
        idempotent: false
      };

      await this.persistIdempotency(idempotencyContext, payment.userId, 200, data, session);
      return data;
    });
  }

  async persistIdempotency(context, userId, statusCode, data, session) {
    if (!context?.key) return;

    await idempotencyKeyRepository.createCompleted(
      {
        key: context.key,
        user_id: context.scope === 'stripe_webhook' ? null : userId,
        scope: context.scope,
        method: context.method ?? 'POST',
        path: context.path ?? '/api/v1/payments_stripe/confirm',
        requestHash: context.requestHash ?? context.key,
        statusCode,
        response: {
          success: true,
          message: context.message ?? 'Pago confirmado correctamente',
          data
        },
        resultVersion: 1
      },
      session
    );
  }

  async failPaymentFromWebhook(paymentId, reason, eventId, idempotencyContext) {
    return runTransactionWithRetry(async (session) => {
      const payment = await paymentRepository.findById(paymentId, session);
      if (!payment) {
        throw new AppError('Pago no encontrado', 404, 'PAYMENT_NOT_FOUND');
      }

      if (payment.status !== 'pending') {
        const data = { received: true, status: payment.status };
        await this.persistIdempotency(idempotencyContext, null, 200, data, session);
        return data;
      }

      await paymentRepository.markFailed(
        payment._id,
        reason,
        { lastWebhookEventId: eventId },
        session
      );
      await orderRepository.markCancelled(payment.orderId, session);
      const cancelledTickets = await ticketRepository.cancelByOrderId(
        payment.orderId,
        new Date(),
        session
      );

      const counts = new Map();
      for (const ticket of cancelledTickets) {
        const depId = String(ticket.departureId);
        counts.set(depId, (counts.get(depId) ?? 0) + 1);
      }
      for (const [departureId, count] of counts.entries()) {
        await departureRepository.releaseReservedSeats(departureId, count, session);
      }

      const data = { received: true, status: 'failed' };
      await this.persistIdempotency(idempotencyContext, null, 200, data, session);
      return data;
    });
  }

  async refundPaidOrderFromWebhook(paymentId, reason, eventId, idempotencyContext) {
    return runTransactionWithRetry(async (session) => {
      const payment = await paymentRepository.findById(paymentId, session);
      if (!payment) {
        throw new AppError('Pago no encontrado', 404, 'PAYMENT_NOT_FOUND');
      }

      if (payment.status !== 'paid') {
        const data = { received: true, status: payment.status };
        await this.persistIdempotency(idempotencyContext, null, 200, data, session);
        return data;
      }

      await paymentRepository.markFailed(
        payment._id,
        reason || 'STRIPE_CHARGE_REFUNDED',
        { lastWebhookEventId: eventId },
        session
      );
      await orderRepository.markCancelledFromPaid(payment.orderId, session);
      const refundedTickets = await ticketRepository.refundConfirmedByOrderId(
        payment.orderId,
        new Date(),
        session
      );

      const counts = new Map();
      for (const ticket of refundedTickets) {
        const depId = String(ticket.departureId);
        counts.set(depId, (counts.get(depId) ?? 0) + 1);
      }
      for (const [departureId, count] of counts.entries()) {
        await departureRepository.releaseConfirmedSeats(departureId, count, session);
      }

      const data = { received: true, status: 'refunded', refundedTickets: refundedTickets.length };
      await this.persistIdempotency(idempotencyContext, null, 200, data, session);
      return data;
    });
  }

  async cancelPendingOrder(actor, rawOrderId, options = {}) {
    if (!actor || (actor.role !== 'USER' && actor.role !== 'ADMIN')) {
      throw new AppError('Solo los usuarios pueden cancelar sus reservas', 403, 'FORBIDDEN');
    }

    const orderId = validateId(rawOrderId, 'ID de pedido inválido');
    const reason = options.reason || (actor.role === 'ADMIN' ? 'CANCELLED_BY_ADMIN' : 'CANCELLED_BY_USER');

    const result = await runTransactionWithRetry(async (session) => {
      const order = await orderRepository.findById(orderId, session);
      if (!order) {
        throw new AppError('Pedido no encontrado', 404, 'ORDER_NOT_FOUND');
      }

      if (actor.role !== 'ADMIN' && String(order.userId) !== String(actor.id)) {
        throw new AppError('Solo el usuario propietario puede cancelar este pedido', 403, 'FORBIDDEN');
      }

      if (order.status !== 'pending') {
        throw new AppError('El pedido ya no está pendiente de pago', 409, 'ORDER_NOT_CANCELLABLE');
      }

      const cancelledOrder = await orderRepository.markCancelled(order._id, session);
      if (!cancelledOrder) {
        throw new AppError('El pedido ya no está pendiente de pago', 409, 'ORDER_NOT_CANCELLABLE');
      }

      const payment = await paymentRepository.findByOrderId(order._id, session);
      let stripeIntentToCancel = null;
      if (payment) {
        if (payment.externalPaymentId && (payment.provider === 'stripe' || payment.method === 'stripe')) {
          stripeIntentToCancel = payment.externalPaymentId;
        }
        await paymentRepository.markFailed(payment._id, reason, {}, session);
      }

      const cancelledTickets = await ticketRepository.cancelByOrderId(order._id, new Date(), session);
      const counts = new Map();
      for (const ticket of cancelledTickets) {
        const depId = String(ticket.departureId);
        counts.set(depId, (counts.get(depId) ?? 0) + 1);
      }
      for (const [departureId, count] of counts.entries()) {
        await departureRepository.releaseReservedSeats(departureId, count, session);
      }

      return {
        orderId: String(order._id),
        status: 'cancelled',
        cancelledTickets: cancelledTickets.length,
        stripeIntentToCancel
      };
    });

    if (result.stripeIntentToCancel) {
      await bookingExpirationService.cancelStripeIntentBestEffort(result.stripeIntentToCancel);
    }

    return {
      orderId: result.orderId,
      status: result.status,
      cancelledTickets: result.cancelledTickets
    };
  }

  async cancelPendingOrdersByUser(userId) {
    const orderIds = await orderRepository.findPendingIdsByUserId(userId);
    for (const orderId of orderIds) {
      await this.cancelPendingOrder({ id: userId, role: 'ADMIN' }, orderId, {
        reason: 'USER_DELETED'
      });
    }
    return { cancelledOrders: orderIds.length };
  }

  async getOrderPaymentForNewPayment(actor, rawOrderId) {
    if (!actor || actor.role !== 'USER') {
      throw new AppError('Solo los usuarios pueden iniciar pagos', 403, 'FORBIDDEN');
    }

    const orderId = validateId(rawOrderId, 'ID de pedido inválido');
    await bookingExpirationService.expireOverdueBookings({ orderId, limit: 1 });

    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new AppError('Pedido no encontrado', 404, 'ORDER_NOT_FOUND');
    }

    if (String(order.userId) !== String(actor.id)) {
      throw new AppError('Solo el usuario propietario puede pagar este pedido', 403, 'FORBIDDEN');
    }

    if (order.status !== 'pending') {
      throw new AppError('El pedido ya no está pendiente de pago', 409, 'ORDER_NOT_PAYABLE');
    }

    const payment = await paymentRepository.findByOrderId(order._id);
    if (!payment) {
      throw new AppError('Pago no encontrado para este pedido', 404, 'PAYMENT_NOT_FOUND');
    }

    if (payment.status !== 'pending') {
      throw new AppError('El pago ya no está pendiente', 409, 'PAYMENT_NOT_CONFIRMABLE');
    }

    const tickets = await ticketRepository.findByOrderId(order._id);
    if (!tickets.length) {
      throw new AppError('No hay reservas asociadas al pedido', 404, 'BOOKING_NOT_FOUND');
    }

    const now = Date.now();
    const hasExpired = tickets.some(
      (ticket) =>
        ticket.status === 'expired' ||
        (ticket.status === 'pending_payment' && new Date(ticket.expiresAt).getTime() < now)
    );
    if (hasExpired) {
      throw new AppError('La reserva ha expirado por superar el tiempo límite', 409, 'BOOKING_EXPIRED');
    }

    return { order, payment };
  }

  async getOrderPaymentForStripeConfirm(actor, rawOrderId) {
    if (!actor || actor.role !== 'USER') {
      throw new AppError('Solo los usuarios pueden confirmar pagos', 403, 'FORBIDDEN');
    }

    const orderId = validateId(rawOrderId, 'ID de pedido inválido');
    const order = await orderRepository.findById(orderId);
    if (!order) {
      throw new AppError('Pedido no encontrado', 404, 'ORDER_NOT_FOUND');
    }

    if (String(order.userId) !== String(actor.id)) {
      throw new AppError('Solo el usuario propietario puede confirmar este pedido', 403, 'FORBIDDEN');
    }

    const payment = await paymentRepository.findByOrderId(order._id);
    if (!payment) {
      throw new AppError('Pago no encontrado para este pedido', 404, 'PAYMENT_NOT_FOUND');
    }

    return { order, payment };
  }

  async findPaymentForWebhook({ metadataPaymentId, metadataOrderId, externalId }) {
    if (metadataPaymentId && mongoose.isValidObjectId(metadataPaymentId)) {
      return paymentRepository.findById(metadataPaymentId);
    }
    if (metadataOrderId && mongoose.isValidObjectId(metadataOrderId)) {
      return paymentRepository.findByOrderId(metadataOrderId);
    }
    if (externalId) {
      return paymentRepository.findByExternalPaymentId(externalId);
    }
    return null;
  }

  async findCompletedWebhookEvent(eventId) {
    return idempotencyKeyRepository.findCompleted(null, eventId, 'stripe_webhook');
  }
}

module.exports = new CheckoutService();
