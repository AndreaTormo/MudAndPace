const Stripe = require('stripe');
const checkoutService = require('./checkout.service');
const checkoutStripeService = require('./checkout_stripe.service');
const orderRepository = require('../repositories/order.repository');
const paymentRepository = require('../repositories/payment.repository');
const { AppError, normalizeAppError } = require('../utils/appError');
const { toCents, assertStripeEventMatchesPayment } = require('../utils/stripePayment.util');

const EXPIRED_ERROR_CODES = new Set(['BOOKING_EXPIRED', 'PAYMENT_NOT_CONFIRMABLE']);

async function refundLateStripePayment(stripe, paymentIntentId, order, payment) {
  if (!paymentIntentId || !String(paymentIntentId).startsWith('pi_')) {
    return false;
  }
  try {
    await stripe.refunds.create(
      {
        payment_intent: paymentIntentId,
        reason: 'requested_by_customer',
        metadata: {
          orderId: String(order._id),
          paymentId: String(payment._id),
          reason: 'BOOKING_EXPIRED'
        }
      },
      { idempotencyKey: `refund_expired_${paymentIntentId}` }
    );
  } catch (refundError) {
    if (refundError?.code !== 'charge_already_refunded') {
      throw refundError;
    }
  }

  if (payment.status === 'pending') {
    await paymentRepository.markFailed(payment._id, 'BOOKING_EXPIRED_REFUNDED');
  }
  return true;
}

let cachedStripeClient = null;
let cachedStripeKey = null;

function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new AppError('Stripe no está configurado en el servidor', 503, 'STRIPE_NOT_CONFIGURED');
  }
  if (!cachedStripeClient || cachedStripeKey !== secretKey) {
    cachedStripeClient = new Stripe(secretKey);
    cachedStripeKey = secretKey;
  }
  return cachedStripeClient;
}

function parseWebhookEvent(rawBody, signatureHeader) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (!secret || !secretKey) {
    throw new AppError(
      'El webhook de Stripe no está configurado en el servidor',
      503,
      'STRIPE_WEBHOOK_NOT_CONFIGURED'
    );
  }

  if (!signatureHeader || typeof signatureHeader !== 'string') {
    throw new AppError('Firma de webhook inválida', 400, 'INVALID_WEBHOOK_SIGNATURE');
  }

  if (!Buffer.isBuffer(rawBody) && typeof rawBody !== 'string') {
    throw new AppError('Cuerpo de webhook inválido', 400, 'INVALID_WEBHOOK_PAYLOAD');
  }

  try {
    return getStripeClient().webhooks.constructEvent(rawBody, signatureHeader, secret);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Firma de webhook inválida', 400, 'INVALID_WEBHOOK_SIGNATURE');
  }
}

class PaymentStripeService {
  async createPaymentIntent(actor, rawOrderId) {
    try {
      const { order, payment } = await checkoutService.getOrderPaymentForNewPayment(actor, rawOrderId);
      const stripe = getStripeClient();

      if (payment.externalPaymentId) {
        const existingIntent = await stripe.paymentIntents.retrieve(payment.externalPaymentId);
        if (existingIntent.status === 'canceled') {
          throw new AppError(
            'El intento de pago de Stripe fue cancelado',
            409,
            'PAYMENT_NOT_CONFIRMABLE'
          );
        }
        if (
          String(existingIntent.currency || '').toLowerCase() !==
            String(order.currency || 'EUR').toLowerCase() ||
          Number(existingIntent.amount) !== toCents(order.amount) ||
          (existingIntent.metadata?.orderId &&
            existingIntent.metadata.orderId !== String(order._id)) ||
          (existingIntent.metadata?.paymentId &&
            existingIntent.metadata.paymentId !== String(payment._id))
        ) {
          throw new AppError(
            'Los datos del pago en Stripe no coinciden con el pedido',
            409,
            'STRIPE_PAYMENT_MISMATCH'
          );
        }
        await checkoutStripeService.saveIntent(payment._id, {
          orderId: order._id,
          paymentIntentId: existingIntent.id,
          intentStatus: existingIntent.status,
          simulation: false
        });

        return {
          clientSecret: existingIntent.client_secret,
          paymentIntentId: existingIntent.id,
          paymentId: String(payment._id),
          orderId: String(order._id),
          amount: order.amount,
          currency: order.currency,
          status: existingIntent.status,
          alreadySucceeded: existingIntent.status === 'succeeded'
        };
      }

      const amountInCents = toCents(order.amount);
      if (!Number.isInteger(amountInCents) || amountInCents <= 0) {
        throw new AppError('El importe del pedido no es válido para Stripe', 400, 'INVALID_AMOUNT');
      }

      const idempotencyKey = `pi_order_${String(order._id)}`;
      const createdIntent = await stripe.paymentIntents.create(
        {
          amount: amountInCents,
          currency: String(order.currency || 'EUR').toLowerCase(),
          automatic_payment_methods: { enabled: true },
          metadata: {
            orderId: String(order._id),
            paymentId: String(payment._id),
            userId: String(actor.id)
          }
        },
        { idempotencyKey }
      );

      const savedPayment = await checkoutStripeService.attachIntent(payment._id, {
        externalPaymentId: createdIntent.id,
        idempotencyKey
      });

      let finalIntent = createdIntent;
      if (savedPayment?.externalPaymentId && savedPayment.externalPaymentId !== createdIntent.id) {
        finalIntent = await stripe.paymentIntents.retrieve(savedPayment.externalPaymentId);
      }

      await checkoutStripeService.saveIntent(payment._id, {
        orderId: order._id,
        paymentIntentId: finalIntent.id,
        intentStatus: finalIntent.status,
        simulation: false
      });

      return {
        clientSecret: finalIntent.client_secret,
        paymentIntentId: finalIntent.id,
        paymentId: String(payment._id),
        orderId: String(order._id),
        amount: order.amount,
        currency: order.currency,
        status: finalIntent.status
      };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async confirmPayment(actor, rawOrderId, context = {}) {
    try {
      const { order, payment } = await checkoutService.getOrderPaymentForStripeConfirm(actor, rawOrderId);
      const idempotencyContext = context?.idempotency
        ? {
            ...context.idempotency,
            message: 'Pago confirmado correctamente'
          }
        : null;

      if (payment.status === 'paid') {
        return await checkoutService.confirmPayment(
          String(payment._id),
          actor,
          {},
          idempotencyContext
        );
      }

      if (order.status !== 'pending' || payment.status !== 'pending') {
        if (payment.externalPaymentId && payment.failureReason === 'BOOKING_EXPIRED') {
          const stripe = getStripeClient();
          const intent = await stripe.paymentIntents.retrieve(payment.externalPaymentId);
          if (intent.status === 'succeeded') {
            await refundLateStripePayment(stripe, intent.id, order, payment);
            throw new AppError(
              'La reserva expiró antes de confirmar el pago. Se ha iniciado el reembolso automático.',
              409,
              'BOOKING_EXPIRED_REFUNDED'
            );
          }
        }
        throw new AppError(
          'El pedido o pago ya no está pendiente de confirmación',
          409,
          'PAYMENT_NOT_CONFIRMABLE'
        );
      }

      if (!payment.externalPaymentId) {
        throw new AppError(
          'No existe un PaymentIntent asociado a este pedido',
          409,
          'STRIPE_INTENT_MISSING'
        );
      }

      const stripe = getStripeClient();
      const intent = await stripe.paymentIntents.retrieve(payment.externalPaymentId);

      if (intent.status !== 'succeeded') {
        throw new AppError(
          'El pago aún no ha sido completado en Stripe',
          409,
          'PAYMENT_NOT_SUCCEEDED'
        );
      }

      const expectedCurrency = String(order.currency || 'EUR').toLowerCase();
      const expectedCents = toCents(order.amount);
      if (
        String(intent.currency || '').toLowerCase() !== expectedCurrency ||
        Number(intent.amount_received ?? intent.amount) !== expectedCents ||
        (intent.metadata?.orderId && intent.metadata.orderId !== String(order._id)) ||
        (intent.metadata?.paymentId && intent.metadata.paymentId !== String(payment._id))
      ) {
        throw new AppError(
          'Los datos del pago en Stripe no coinciden con el pedido',
          409,
          'STRIPE_PAYMENT_MISMATCH'
        );
      }

      await checkoutStripeService.saveIntent(payment._id, {
        orderId: order._id,
        paymentIntentId: intent.id,
        intentStatus: intent.status,
        simulation: false
      });

      try {
        return await checkoutService.confirmPayment(
          String(payment._id),
          actor,
          {
            provider: 'stripe',
            externalPaymentId: intent.id
          },
          idempotencyContext
        );
      } catch (confirmError) {
        if (EXPIRED_ERROR_CODES.has(confirmError?.code)) {
          await refundLateStripePayment(stripe, intent.id, order, payment);
          throw new AppError(
            'La reserva expiró antes de confirmar el pago. Se ha iniciado el reembolso automático.',
            409,
            'BOOKING_EXPIRED_REFUNDED'
          );
        }
        throw confirmError;
      }
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async handleStripeWebhook(rawBody, signatureHeader) {
    try {
      const event = parseWebhookEvent(rawBody, signatureHeader);

      if (!event?.id || !event?.type) {
        throw new AppError('Evento de webhook inválido', 400, 'INVALID_WEBHOOK_PAYLOAD');
      }

      const existing = await checkoutService.findCompletedWebhookEvent(event.id);
      if (existing) {
        return { received: true, duplicate: true, ...(existing.response?.data ?? {}) };
      }

      const supportedEvents = new Set([
        'payment_intent.succeeded',
        'checkout.session.completed',
        'payment_intent.payment_failed',
        'payment_intent.canceled',
        'checkout.session.expired',
        'charge.refunded'
      ]);
      if (!supportedEvents.has(event.type)) {
        return { received: true, ignored: true, type: event.type };
      }

      const dataObject = event.data?.object ?? {};
      const metadataPaymentId = dataObject.metadata?.paymentId;
      const metadataOrderId = dataObject.metadata?.orderId;
      const externalId = dataObject.payment_intent || dataObject.id || null;

      const payment = await checkoutService.findPaymentForWebhook({
        metadataPaymentId,
        metadataOrderId,
        externalId
      });

      if (!payment) {
        throw new AppError('Pago asociado al webhook no encontrado', 404, 'PAYMENT_NOT_FOUND');
      }

      const order = await orderRepository.findById(payment.orderId);
      if (!order) {
        throw new AppError('Pedido asociado al webhook no encontrado', 404, 'ORDER_NOT_FOUND');
      }

      assertStripeEventMatchesPayment({
        payment,
        order,
        dataObject,
        eventType: event.type
      });

      const idempotencyContext = {
        key: event.id,
        scope: 'stripe_webhook',
        method: 'POST',
        path: '/api/v1/payments_stripe/webhook/stripe',
        requestHash: event.id,
        message: 'Webhook procesado correctamente'
      };

      if (event.type === 'payment_intent.succeeded' || event.type === 'checkout.session.completed') {
        if (externalId) {
          await checkoutStripeService.saveIntent(payment._id, {
            orderId: order._id,
            paymentIntentId: externalId,
            intentStatus: 'succeeded',
            lastWebhookEventId: event.id,
            simulation: false
          });
        }

        try {
          return await checkoutService.confirmPayment(
            String(payment._id),
            null,
            {
              provider: 'stripe',
              externalPaymentId: externalId,
              lastWebhookEventId: event.id
            },
            idempotencyContext
          );
        } catch (confirmError) {
          if (EXPIRED_ERROR_CODES.has(confirmError?.code) && externalId && payment.status !== 'paid') {
            await refundLateStripePayment(getStripeClient(), externalId, order, payment);
            return { received: true, refunded: true, reason: 'BOOKING_EXPIRED' };
          }
          throw confirmError;
        }
      }

      if (
        event.type === 'payment_intent.payment_failed' ||
        event.type === 'payment_intent.canceled' ||
        event.type === 'checkout.session.expired'
      ) {
        return await checkoutService.failPaymentFromWebhook(
          String(payment._id),
          dataObject.last_payment_error?.message || dataObject.cancellation_reason || event.type,
          event.id,
          idempotencyContext
        );
      }

      if (event.type === 'charge.refunded') {
        return await checkoutService.refundPaidOrderFromWebhook(
          String(payment._id),
          'STRIPE_CHARGE_REFUNDED',
          event.id,
          idempotencyContext
        );
      }

      return { received: true, ignored: true, type: event.type };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }
}

module.exports = new PaymentStripeService();
