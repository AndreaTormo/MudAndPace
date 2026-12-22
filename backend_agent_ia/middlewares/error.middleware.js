const { AppError } = require('../utils/appError');

function errorMiddleware(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'Error interno del servidor';
  let details = err.details;
  const isAppError = err instanceof AppError;

  if (!isAppError) {
    if (statusCode >= 500) {
      console.error(err);
      statusCode = 500;
      code = 'INTERNAL_ERROR';
      message = 'Error interno del servidor';
      details = undefined;
    } else {
      code = code === 'INTERNAL_SERVER_ERROR' ? 'BAD_REQUEST' : code;
      message = 'Petición inválida';
      details = undefined;
    }
  } else if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(details ? { details } : {})
    }
  });
}

module.exports = errorMiddleware;
