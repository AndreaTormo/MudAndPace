const errorMiddleware = require('./error.middleware');
const { AppError } = require('../utils/appError');

function createResponse() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis()
  };
}

describe('errorMiddleware', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('oculta el mensaje y los detalles de un error 500 no controlado', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = createResponse();
    const error = new Error('Fallo interno de MongoDB con datos sensibles');

    errorMiddleware(error, {}, res, jest.fn());

    expect(consoleError).toHaveBeenCalledWith(error);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Error interno del servidor',
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Error interno del servidor'
      }
    });
  });

  test('mantiene los AppError controlados con su código y estado', () => {
    const res = createResponse();
    const error = new AppError('Servicio no disponible', 503, 'SERVICE_UNAVAILABLE');

    errorMiddleware(error, {}, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Servicio no disponible',
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Servicio no disponible'
      }
    });
  });
});
