const { successBody, errorBody, sendSuccess } = require('./response');

describe('API response helpers', () => {
  it('creates the unified success envelope and preserves pagination metadata', () => {
    expect(
      successBody({
        message: 'Listado obtenido',
        data: [],
        pagination: { total: 0, page: 1 }
      })
    ).toEqual({
      success: true,
      message: 'Listado obtenido',
      data: [],
      pagination: { total: 0, page: 1 }
    });
  });

  it('creates the unified error envelope', () => {
    expect(errorBody('VALIDATION_ERROR', 'Datos inválidos', [{ path: 'name' }])).toEqual({
      success: false,
      message: 'Datos inválidos',
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Datos inválidos',
        details: [{ path: 'name' }]
      }
    });
  });

  it('sends successful responses with the requested status', () => {
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };

    sendSuccess(response, { status: 201, message: 'Creado', data: { id: '1' } });

    expect(response.status).toHaveBeenCalledWith(201);
    expect(response.json).toHaveBeenCalledWith({
      success: true,
      message: 'Creado',
      data: { id: '1' }
    });
  });
});
