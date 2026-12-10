jest.mock('../repositories/departure.repository', () => ({
  findByIdIncludingDeleted: jest.fn(),
  softDeleteById: jest.fn(),
  hardDeleteById: jest.fn(),
  setActivation: jest.fn()
}));

jest.mock('../repositories/ticket.repository', () => ({
  existsActiveByDepartureId: jest.fn(),
  existsAnyByDepartureId: jest.fn()
}));

jest.mock('../repositories/order.item.repository', () => ({
  existsByDepartureId: jest.fn()
}));

jest.mock('../repositories/cartItem.repository', () => ({
  deleteByDepartureId: jest.fn()
}));

jest.mock('./comment.service', () => ({
  deleteByDeparture: jest.fn()
}));

jest.mock('./rating.service', () => ({
  deleteByDeparture: jest.fn()
}));

const departureRepository = require('../repositories/departure.repository');
const ticketRepository = require('../repositories/ticket.repository');
const orderItemRepository = require('../repositories/order.item.repository');
const cartItemRepository = require('../repositories/cartItem.repository');
const departureService = require('./departure.service');
const { checkoutConfirmSchema } = require('../validators/checkout.validator');

describe('Departure referential integrity and checkoutConfirmSchema', () => {
  const validId = '507f1f77bcf86cd799439011';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('checkoutConfirmSchema accepts valid orderId and rejects unknown keys', () => {
    expect(checkoutConfirmSchema.safeParse({ orderId: validId }).success).toBe(true);
    expect(checkoutConfirmSchema.safeParse({ orderId: validId, extra: 1 }).success).toBe(false);
    expect(checkoutConfirmSchema.safeParse({ orderId: 'invalid' }).success).toBe(false);
  });

  test('softDelete blocks when active bookings exist', async () => {
    departureRepository.findByIdIncludingDeleted.mockResolvedValue({
      _id: validId,
      deleted_at: null
    });
    ticketRepository.existsActiveByDepartureId.mockResolvedValue(true);

    await expect(departureService.softDelete(validId)).rejects.toMatchObject({
      statusCode: 409,
      code: 'DEPARTURE_HAS_ACTIVE_BOOKINGS'
    });
    expect(departureRepository.softDeleteById).not.toHaveBeenCalled();
  });

  test('softDelete succeeds and cleans cart items when no active bookings exist', async () => {
    departureRepository.findByIdIncludingDeleted.mockResolvedValue({
      _id: validId,
      deleted_at: null
    });
    ticketRepository.existsActiveByDepartureId.mockResolvedValue(false);
    departureRepository.softDeleteById.mockResolvedValue({
      _id: validId,
      capacity: 50,
      bookedParticipants: 0,
      reservedParticipants: 0,
      deleted_at: new Date()
    });
    cartItemRepository.deleteByDepartureId.mockResolvedValue({ deletedCount: 2 });

    const result = await departureService.softDelete(validId);
    expect(result._id).toBe(validId);
    expect(cartItemRepository.deleteByDepartureId).toHaveBeenCalledWith(validId);
  });

  test('hardDelete blocks when historical tickets or order items exist', async () => {
    departureRepository.findByIdIncludingDeleted.mockResolvedValue({
      _id: validId,
      deleted_at: new Date()
    });
    ticketRepository.existsAnyByDepartureId.mockResolvedValue(false);
    orderItemRepository.existsByDepartureId.mockResolvedValue(true);

    await expect(departureService.hardDelete(validId)).rejects.toMatchObject({
      statusCode: 409,
      code: 'DEPARTURE_HAS_BOOKINGS'
    });
    expect(departureRepository.hardDeleteById).not.toHaveBeenCalled();
  });

  test('setActivation(false) blocks when active bookings exist', async () => {
    ticketRepository.existsActiveByDepartureId.mockResolvedValue(true);

    await expect(departureService.setActivation(validId, { isActive: false })).rejects.toMatchObject({
      statusCode: 409,
      code: 'DEPARTURE_HAS_ACTIVE_BOOKINGS'
    });
    expect(departureRepository.setActivation).not.toHaveBeenCalled();
  });
});
