jest.mock('mongoose', () => ({
  isValidObjectId: jest.fn(),
  startSession: jest.fn()
}));

jest.mock('../repositories/cart.repository', () => ({
  getOrCreateByUserId: jest.fn(),
  updateVersionAndTotals: jest.fn()
}));

jest.mock('../repositories/cartItem.repository', () => ({
  findByCartAndDeparture: jest.fn(),
  findByCartWithDetails: jest.fn(),
  findByIdAndCart: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  removeById: jest.fn(),
  clearByCart: jest.fn(),
  aggregateTotals: jest.fn()
}));

jest.mock('../repositories/idempotencyKey.repository', () => ({
  findCompleted: jest.fn(),
  createCompleted: jest.fn()
}));

jest.mock('./departure.service', () => ({
  assertAvailable: jest.fn()
}));

const mongoose = require('mongoose');
const cartRepository = require('../repositories/cart.repository');
const cartItemRepository = require('../repositories/cartItem.repository');
const idempotencyKeyRepository = require('../repositories/idempotencyKey.repository');
const departureService = require('./departure.service');
const { AppError } = require('../utils/appError');
const cartService = require('./cart.service');

const USER_ID = '665a1b2c3d4e5f6071829301';
const DEPARTURE_ID = '665a1b2c3d4e5f6071829302';
const ITEM_ID = '665a1b2c3d4e5f6071829303';
const KEY = '123e4567-e89b-42d3-a456-426614174000';

const baseCart = {
  _id: 'cart-1',
  user_id: USER_ID,
  total: 0,
  total_items: 0,
  version: 0,
  created_At: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-01T00:00:00Z')
};

function context(overrides = {}) {
  return {
    statusCode: 200,
    message: 'Carrito actualizado correctamente',
    expectedVersion: 0,
    idempotency: {
      key: KEY,
      method: 'POST',
      path: '/api/v1/cart/items',
      requestHash: 'request-hash'
    },
    ...overrides
  };
}

function buildItem(overrides = {}) {
  return {
    _id: ITEM_ID,
    cart_id: 'cart-1',
    departure_id: DEPARTURE_ID,
    quantity: 1,
    stock: 5,
    price: 10,
    total_price: 10,
    created_At: new Date('2026-01-01T00:00:00Z'),
    updated_at: new Date('2026-01-01T00:00:00Z'),
    ...overrides
  };
}

describe('CartService', () => {
  let session;

  beforeEach(() => {
    jest.resetAllMocks();

    session = {
      withTransaction: jest.fn(async (work) => work()),
      endSession: jest.fn(async () => undefined)
    };
    mongoose.isValidObjectId.mockReturnValue(true);
    mongoose.startSession.mockResolvedValue(session);

    cartRepository.getOrCreateByUserId.mockResolvedValue(baseCart);
    cartRepository.updateVersionAndTotals.mockImplementation(async (_id, expectedVersion, totals) => ({
      ...baseCart,
      ...totals,
      version: expectedVersion + 1
    }));

    cartItemRepository.findByCartAndDeparture.mockResolvedValue(null);
    cartItemRepository.findByCartWithDetails.mockResolvedValue([]);
    cartItemRepository.findByIdAndCart.mockResolvedValue(null);
    cartItemRepository.create.mockImplementation(async (data) => buildItem(data));
    cartItemRepository.updateById.mockImplementation(async (id, data) =>
      buildItem({ _id: id, ...data })
    );
    cartItemRepository.removeById.mockResolvedValue({ deletedCount: 1 });
    cartItemRepository.clearByCart.mockResolvedValue({ deletedCount: 0 });
    cartItemRepository.aggregateTotals.mockResolvedValue({ total: 0, total_items: 0 });

    idempotencyKeyRepository.createCompleted.mockResolvedValue({ key: KEY });

    departureService.assertAvailable.mockResolvedValue({ price: 10, stock: 5 });
  });

  test('usa transacción, incrementa version y guarda la respuesta idempotente al añadir', async () => {
    cartItemRepository.aggregateTotals.mockResolvedValue({ total: 10, total_items: 1 });
    cartItemRepository.findByCartWithDetails.mockResolvedValue([buildItem()]);

    const result = await cartService.addItem(USER_ID, DEPARTURE_ID, context({ statusCode: 201 }));

    expect(mongoose.startSession).toHaveBeenCalledTimes(1);
    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
    expect(cartRepository.getOrCreateByUserId).toHaveBeenCalledWith(USER_ID, session);
    expect(departureService.assertAvailable).toHaveBeenCalledWith(DEPARTURE_ID, 1);
    expect(cartItemRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        cart_id: 'cart-1',
        departure_id: DEPARTURE_ID,
        quantity: 1,
        stock: 5,
        price: 10,
        total_price: 10
      }),
      session
    );
    expect(cartRepository.updateVersionAndTotals).toHaveBeenCalledWith(
      'cart-1',
      0,
      { total: 10, total_items: 1 },
      session
    );
    expect(idempotencyKeyRepository.createCompleted).toHaveBeenCalledWith(
      expect.objectContaining({
        key: KEY,
        user_id: USER_ID,
        statusCode: 201,
        resultVersion: 1,
        response: expect.objectContaining({ data: expect.objectContaining({ version: 1 }) })
      }),
      session
    );
    expect(result.version).toBe(1);
    expect(result.items[0].id).toBe(ITEM_ID);
  });

  test('incrementa la cantidad del item existente sin insertar un duplicado', async () => {
    cartItemRepository.findByCartAndDeparture.mockResolvedValue(
      buildItem({ quantity: 2, total_price: 20 })
    );
    cartItemRepository.aggregateTotals.mockResolvedValue({ total: 30, total_items: 3 });
    cartItemRepository.findByCartWithDetails.mockResolvedValue([
      buildItem({ quantity: 3, total_price: 30 })
    ]);

    const result = await cartService.addItem(USER_ID, DEPARTURE_ID, context());

    expect(departureService.assertAvailable).toHaveBeenCalledWith(DEPARTURE_ID, 3);
    expect(cartItemRepository.create).not.toHaveBeenCalled();
    expect(cartItemRepository.updateById).toHaveBeenCalledWith(
      ITEM_ID,
      {
        quantity: 3,
        stock: 5,
        price: 10,
        total_price: 30
      },
      session
    );
    expect(result.total_items).toBe(3);
  });

  test('rechaza la operación cuando no hay stock suficiente y no guarda idempotencia', async () => {
    departureService.assertAvailable.mockRejectedValue(
      new AppError('No hay suficientes plazas disponibles', 409, 'INSUFFICIENT_STOCK')
    );

    await expect(cartService.addItem(USER_ID, DEPARTURE_ID, context())).rejects.toMatchObject({
      statusCode: 409,
      code: 'INSUFFICIENT_STOCK'
    });

    expect(cartItemRepository.create).not.toHaveBeenCalled();
    expect(cartRepository.updateVersionAndTotals).not.toHaveBeenCalled();
    expect(idempotencyKeyRepository.createCompleted).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  test('reintenta sin transacción en MongoDB standalone', async () => {
    const transactionUnsupported = Object.assign(
      new Error('Transaction numbers are only allowed on a replica set member or mongos'),
      { code: 20, codeName: 'IllegalOperation' }
    );
    session.withTransaction.mockRejectedValueOnce(transactionUnsupported);
    cartItemRepository.aggregateTotals.mockResolvedValue({ total: 10, total_items: 1 });
    cartItemRepository.findByCartWithDetails.mockResolvedValue([buildItem()]);

    const result = await cartService.addItem(USER_ID, DEPARTURE_ID, context({ statusCode: 201 }));

    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
    expect(cartRepository.getOrCreateByUserId).toHaveBeenCalledWith(USER_ID, undefined);
    expect(cartItemRepository.create).toHaveBeenCalledWith(expect.anything(), undefined);
    expect(cartRepository.updateVersionAndTotals).toHaveBeenCalledWith(
      'cart-1',
      0,
      { total: 10, total_items: 1 },
      undefined
    );
    expect(idempotencyKeyRepository.createCompleted).toHaveBeenCalledWith(
      expect.objectContaining({ key: KEY, resultVersion: 1 }),
      undefined
    );
    expect(result.version).toBe(1);
  });

  test('traduce un duplicado concurrente en conflicto de versión', async () => {
    const duplicateError = Object.assign(new Error('duplicate key'), { code: 11000 });
    cartItemRepository.create.mockRejectedValueOnce(duplicateError);

    await expect(cartService.addItem(USER_ID, DEPARTURE_ID, context())).rejects.toMatchObject({
      statusCode: 409,
      code: 'CART_VERSION_CONFLICT'
    });

    expect(cartRepository.updateVersionAndTotals).not.toHaveBeenCalled();
    expect(idempotencyKeyRepository.createCompleted).not.toHaveBeenCalled();
  });

  test('rechaza una versión obsoleta antes de tocar los items', async () => {
    cartRepository.getOrCreateByUserId.mockResolvedValue({ ...baseCart, version: 7 });

    await expect(cartService.addItem(USER_ID, DEPARTURE_ID, context())).rejects.toMatchObject({
      statusCode: 409,
      code: 'CART_VERSION_CONFLICT'
    });

    expect(cartItemRepository.findByCartAndDeparture).not.toHaveBeenCalled();
    expect(cartItemRepository.create).not.toHaveBeenCalled();
    expect(cartRepository.updateVersionAndTotals).not.toHaveBeenCalled();
  });

  test('recalcula totales e incrementa version al reducir la cantidad', async () => {
    cartItemRepository.findByIdAndCart.mockResolvedValue(
      buildItem({ quantity: 3, total_price: 30 })
    );
    cartItemRepository.aggregateTotals.mockResolvedValue({ total: 20, total_items: 2 });
    cartItemRepository.findByCartWithDetails.mockResolvedValue([
      buildItem({ quantity: 2, total_price: 20 })
    ]);

    const result = await cartService.setItemQuantity(
      USER_ID,
      ITEM_ID,
      2,
      context({ method: 'PATCH' })
    );

    expect(departureService.assertAvailable).toHaveBeenCalledWith(DEPARTURE_ID, 2);
    expect(cartItemRepository.updateById).toHaveBeenCalledWith(
      ITEM_ID,
      expect.objectContaining({ quantity: 2, total_price: 20 }),
      session
    );
    expect(result.version).toBe(1);
    expect(result.total).toBe(20);
    expect(result.total_items).toBe(2);
  });

  test('convierte el identificador de salida a texto antes de validar la disponibilidad', async () => {
    cartItemRepository.findByIdAndCart.mockResolvedValue(
      buildItem({ departure_id: { toString: () => DEPARTURE_ID } })
    );

    await cartService.setItemQuantity(USER_ID, ITEM_ID, 2, context({ method: 'PATCH' }));

    expect(departureService.assertAvailable).toHaveBeenCalledWith(DEPARTURE_ID, 2);
  });

  test('recalcula totales a cero al eliminar un item', async () => {
    cartItemRepository.findByIdAndCart.mockResolvedValue(
      buildItem({ quantity: 2, total_price: 20 })
    );
    cartItemRepository.aggregateTotals.mockResolvedValue({ total: 0, total_items: 0 });

    const result = await cartService.removeItem(USER_ID, ITEM_ID, context({ method: 'DELETE' }));

    expect(cartItemRepository.removeById).toHaveBeenCalledWith(ITEM_ID, session);
    expect(cartRepository.updateVersionAndTotals).toHaveBeenCalledWith(
      'cart-1',
      0,
      { total: 0, total_items: 0 },
      session
    );
    expect(result.total).toBe(0);
  });

  test('no permite modificar un item que no pertenece al usuario', async () => {
    cartItemRepository.findByIdAndCart.mockResolvedValue(null);

    await expect(
      cartService.setItemQuantity(USER_ID, ITEM_ID, 2, context({ method: 'PATCH' }))
    ).rejects.toMatchObject({
      statusCode: 404,
      code: 'CART_ITEM_NOT_FOUND'
    });

    expect(cartItemRepository.updateById).not.toHaveBeenCalled();
    expect(idempotencyKeyRepository.createCompleted).not.toHaveBeenCalled();
  });

  test('incluye version y datos de salida y variante al serializar el carrito', async () => {
    cartItemRepository.findByCartWithDetails.mockResolvedValue([
      buildItem({
        departure_id: {
          _id: DEPARTURE_ID,
          slug: 'utmb-mont-blanc-2027-occ-2027-08-26',
          startDatetime: new Date('2027-08-26T06:00:00Z'),
          endDatetime: new Date('2027-08-26T20:00:00Z'),
          eventId: {
            name: 'UTMB Mont-Blanc 2027',
            slug: 'utmb-mont-blanc-2027',
            variants: [{ name: 'OCC', price: 10 }]
          }
        }
      })
    ]);

    const result = await cartService.get(USER_ID);

    expect(result.version).toBe(0);
    expect(result.items[0].departure_id).toBe(DEPARTURE_ID);
    expect(result.items[0].departure).toMatchObject({
      id: DEPARTURE_ID,
      eventName: 'UTMB Mont-Blanc 2027',
      variantName: 'OCC'
    });
    expect(mongoose.startSession).not.toHaveBeenCalled();
  });

  test('vacia el carrito, incrementa version y deja los totales a cero', async () => {
    cartItemRepository.aggregateTotals.mockResolvedValue({ total: 0, total_items: 0 });

    const result = await cartService.clear(USER_ID, context({ method: 'DELETE' }));

    expect(cartItemRepository.clearByCart).toHaveBeenCalledWith('cart-1', session);
    expect(cartRepository.updateVersionAndTotals).toHaveBeenCalledWith(
      'cart-1',
      0,
      { total: 0, total_items: 0 },
      session
    );
    expect(result.version).toBe(1);
    expect(result.items).toEqual([]);
  });
});
