jest.mock('../repositories/event.repository', () => ({
  softDeleteById: jest.fn(),
  hardDeleteById: jest.fn(),
  unpublishById: jest.fn(),
  findById: jest.fn()
}));

jest.mock('../repositories/reference.repository', () => ({}));

jest.mock('../repositories/departure.repository', () => ({
  existsByEventId: jest.fn()
}));

jest.mock('../repositories/ticket.repository', () => ({
  existsActiveByEventId: jest.fn(),
  existsAnyByEventId: jest.fn()
}));

jest.mock('./eventImage.service', () => ({
  removeAllForEvent: jest.fn()
}));

const eventRepository = require('../repositories/event.repository');
const departureRepository = require('../repositories/departure.repository');
const ticketRepository = require('../repositories/ticket.repository');
const eventService = require('./event.service');

describe('Event referential integrity', () => {
  const validId = '507f1f77bcf86cd799439011';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('softDelete blocks when active bookings exist', async () => {
    ticketRepository.existsActiveByEventId.mockResolvedValue(true);

    await expect(eventService.softDelete(validId)).rejects.toMatchObject({
      statusCode: 409,
      code: 'EVENT_HAS_ACTIVE_BOOKINGS'
    });
    expect(eventRepository.softDeleteById).not.toHaveBeenCalled();
  });

  test('hardDelete blocks when departures or tickets exist', async () => {
    departureRepository.existsByEventId.mockResolvedValue(true);
    ticketRepository.existsAnyByEventId.mockResolvedValue(false);

    await expect(eventService.hardDelete(validId)).rejects.toMatchObject({
      statusCode: 409,
      code: 'EVENT_HAS_DEPARTURES_OR_BOOKINGS'
    });
    expect(eventRepository.hardDeleteById).not.toHaveBeenCalled();
  });

  test('unpublish blocks when active bookings exist', async () => {
    ticketRepository.existsActiveByEventId.mockResolvedValue(true);

    await expect(eventService.unpublish(validId)).rejects.toMatchObject({
      statusCode: 409,
      code: 'EVENT_HAS_ACTIVE_BOOKINGS'
    });
    expect(eventRepository.unpublishById).not.toHaveBeenCalled();
  });
});
