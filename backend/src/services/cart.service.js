const mongoose = require('mongoose');
const cartRepository = require('../repositories/cart.repository');
const cartItemRepository = require('../repositories/cartItem.repository');
const idempotencyKeyRepository = require('../repositories/idempotencyKey.repository');
const departureService = require('./departure.service');
const { AppError, normalizeAppError } = require('../utils/appError');
const { validateService } = require('../utils/validation');
const { objectIdSchema } = require('../validators/departure.validator');
const { updateCartItemSchema } = require('../validators/cart.validator');
const { resolveVariantName } = require('../utils/variant.util');

function validateUserId(rawId) {
  const parsed = objectIdSchema.safeParse(rawId);
  if (!parsed.success || !mongoose.isValidObjectId(rawId)) {
    throw new AppError('ID de usuario inválido', 400, 'INVALID_ID');
  }
  return parsed.data;
}

function validateItemId(rawId) {
  const parsed = objectIdSchema.safeParse(rawId);
  if (!parsed.success || !mongoose.isValidObjectId(rawId)) {
    throw new AppError('ID del producto del carrito inválido', 400, 'INVALID_ID');
  }
  return parsed.data;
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

function versionConflict() {
  return new AppError(
    'El carrito ha cambiado en otra pestaña o dispositivo',
    409,
    'CART_VERSION_CONFLICT'
  );
}

function assertActive(cart) {
  if (cart?.status && cart.status !== 'active') {
    throw new AppError(
      'El carrito ya no está activo. Actualiza la página para ver el nuevo carrito.',
      409,
      'CART_NOT_ACTIVE'
    );
  }
}

function assertVersion(cart, expectedVersion) {
  if (!cart || cart.version !== expectedVersion) {
    throw versionConflict();
  }
  assertActive(cart);
}

function serializeDeparture(item) {
  const departure = item.departure_id;
  if (!departure || typeof departure !== 'object' || !departure._id) {
    return null;
  }

  const event = departure.eventId ?? null;
  return {
    id: String(departure._id),
    slug: departure.slug ?? null,
    eventName: event?.name ?? null,
    variantName: resolveVariantName(departure, event),
    startDatetime: departure.startDatetime ?? null,
    endDatetime: departure.endDatetime ?? null
  };
}

function serializeCartItem(item) {
  return {
    id: String(item._id),
    cart_id: String(item.cart_id),
    departure_id: String(item.departure_id?._id ?? item.departure_id),
    departure: serializeDeparture(item),
    quantity: item.quantity,
    stock: item.stock,
    price: item.price,
    total_price: item.total_price,
    created_At: item.created_At,
    updated_at: item.updated_at
  };
}

function serializeCart(cart, items) {
  return {
    id: String(cart._id),
    user_id: String(cart.user_id),
    version: cart.version ?? 0,
    total: cart.total ?? 0,
    total_items: cart.total_items ?? 0,
    status: cart.status ?? 'active',
    orderId: cart.orderId ? String(cart.orderId) : null,
    processedAt: cart.processedAt ?? null,
    items: items.map(serializeCartItem),
    created_At: cart.created_At,
    updated_at: cart.updated_at
  };
}

function isTransactionUnsupported(error) {
  const message = [error?.message, error?.errmsg, error?.codeName].filter(Boolean).join(' ');
  return (
    String(error?.code) === '20' &&
    /Transaction numbers are only allowed on a replica set member or mongos/i.test(message)
  );
}

async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => work(session));
  } catch (error) {
    if (!isTransactionUnsupported(error)) throw error;
    return await work(undefined);
  } finally {
    await session.endSession();
  }
}

async function persistIdempotency(context, userId, statusCode, body, resultVersion, session) {
  if (!context?.idempotency?.key) return;

  await idempotencyKeyRepository.createCompleted(
    {
      key: context.idempotency.key,
      user_id: userId,
      scope: 'cart',
      method: context.idempotency.method,
      path: context.idempotency.path,
      requestHash: context.idempotency.requestHash,
      statusCode,
      response: body,
      resultVersion
    },
    session
  );
}

function responseBody(context, data) {
  return {
    success: true,
    message: context?.message ?? 'Carrito actualizado correctamente',
    data
  };
}

class CartService {
  async get(rawUserId) {
    try {
      const userId = validateUserId(rawUserId);
      const cart = await cartRepository.getOrCreateByUserId(userId);
      const items = await cartItemRepository.findByCartWithDetails(cart._id);
      return serializeCart(cart, items);
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async addItem(rawUserId, rawDepartureId, context) {
    try {
      const userId = validateUserId(rawUserId);
      const expectedVersion = requireExpectedVersion(context);
      const departureId = validateService(objectIdSchema, rawDepartureId);

      return await runInTransaction(async (session) => {
        const cart = await cartRepository.getOrCreateByUserId(userId, session);
        assertVersion(cart, expectedVersion);

        const existing = await cartItemRepository.findByCartAndDeparture(
          cart._id,
          departureId,
          session
        );
        const quantity = existing ? existing.quantity + 1 : 1;
        const { price, stock } = await departureService.assertAvailable(departureId, quantity);
        const values = {
          quantity,
          stock,
          price,
          total_price: price * quantity
        };

        if (existing) {
          await cartItemRepository.updateById(existing._id, values, session);
        } else {
          try {
            await cartItemRepository.create(
              { cart_id: cart._id, departure_id: departureId, ...values },
              session
            );
          } catch (error) {
            if (error?.code === 11000) throw versionConflict();
            throw error;
          }
        }

        const totals = await cartItemRepository.aggregateTotals(cart._id, session);
        const updatedCart = await cartRepository.updateVersionAndTotals(
          cart._id,
          expectedVersion,
          totals,
          session
        );
        if (!updatedCart) throw versionConflict();

        const items = await cartItemRepository.findByCartWithDetails(cart._id, session);
        const data = serializeCart(updatedCart, items);
        const statusCode = context?.statusCode ?? 200;
        const body = responseBody(context, data);
        await persistIdempotency(context, userId, statusCode, body, updatedCart.version, session);
        return data;
      });
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async setItemQuantity(rawUserId, rawItemId, rawQuantity, context) {
    try {
      const userId = validateUserId(rawUserId);
      const expectedVersion = requireExpectedVersion(context);
      const itemId = validateItemId(rawItemId);
      const { quantity } = validateService(updateCartItemSchema, { quantity: rawQuantity });

      return await runInTransaction(async (session) => {
        const cart = await cartRepository.getOrCreateByUserId(userId, session);
        assertVersion(cart, expectedVersion);

        const item = await cartItemRepository.findByIdAndCart(itemId, cart._id, session);
        if (!item) {
          throw new AppError('Producto del carrito no encontrado', 404, 'CART_ITEM_NOT_FOUND');
        }

        const { price, stock } = await departureService.assertAvailable(
          String(item.departure_id),
          quantity
        );
        await cartItemRepository.updateById(
          item._id,
          {
            quantity,
            stock,
            price,
            total_price: price * quantity
          },
          session
        );

        const totals = await cartItemRepository.aggregateTotals(cart._id, session);
        const updatedCart = await cartRepository.updateVersionAndTotals(
          cart._id,
          expectedVersion,
          totals,
          session
        );
        if (!updatedCart) throw versionConflict();

        const items = await cartItemRepository.findByCartWithDetails(cart._id, session);
        const data = serializeCart(updatedCart, items);
        const statusCode = context?.statusCode ?? 200;
        const body = responseBody(context, data);
        await persistIdempotency(context, userId, statusCode, body, updatedCart.version, session);
        return data;
      });
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async removeItem(rawUserId, rawItemId, context) {
    try {
      const userId = validateUserId(rawUserId);
      const expectedVersion = requireExpectedVersion(context);
      const itemId = validateItemId(rawItemId);

      return await runInTransaction(async (session) => {
        const cart = await cartRepository.getOrCreateByUserId(userId, session);
        assertVersion(cart, expectedVersion);

        const item = await cartItemRepository.findByIdAndCart(itemId, cart._id, session);
        if (!item) {
          throw new AppError('Producto del carrito no encontrado', 404, 'CART_ITEM_NOT_FOUND');
        }

        await cartItemRepository.removeById(item._id, session);
        const totals = await cartItemRepository.aggregateTotals(cart._id, session);
        const updatedCart = await cartRepository.updateVersionAndTotals(
          cart._id,
          expectedVersion,
          totals,
          session
        );
        if (!updatedCart) throw versionConflict();

        const items = await cartItemRepository.findByCartWithDetails(cart._id, session);
        const data = serializeCart(updatedCart, items);
        const statusCode = context?.statusCode ?? 200;
        const body = responseBody(context, data);
        await persistIdempotency(context, userId, statusCode, body, updatedCart.version, session);
        return data;
      });
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async clear(rawUserId, context) {
    try {
      const userId = validateUserId(rawUserId);
      const expectedVersion = requireExpectedVersion(context);

      return await runInTransaction(async (session) => {
        const cart = await cartRepository.getOrCreateByUserId(userId, session);
        assertVersion(cart, expectedVersion);

        await cartItemRepository.clearByCart(cart._id, session);
        const totals = await cartItemRepository.aggregateTotals(cart._id, session);
        const updatedCart = await cartRepository.updateVersionAndTotals(
          cart._id,
          expectedVersion,
          totals,
          session
        );
        if (!updatedCart) throw versionConflict();

        const data = serializeCart(updatedCart, []);
        const statusCode = context?.statusCode ?? 200;
        const body = responseBody(context, data);
        await persistIdempotency(context, userId, statusCode, body, updatedCart.version, session);
        return data;
      });
    } catch (error) {
      throw normalizeAppError(error);
    }
  }
}

module.exports = new CartService();
