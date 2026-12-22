const fs = require('fs');
const { AppError } = require('../utils/appError');
const { sendError } = require('../utils/response');

function uploadedFiles(req) {
  if (req.file) {
    return [req.file];
  }
  if (Array.isArray(req.files)) {
    return req.files;
  }
  if (req.files && typeof req.files === 'object') {
    return Object.values(req.files).flat();
  }
  return [];
}

function cleanupUploads(req) {
  for (const file of uploadedFiles(req)) {
    if (file?.path) {
      fs.unlink(file.path, () => {});
    }
  }
}

function multerMessage(code, req) {
  switch (code) {
    case 'LIMIT_FILE_SIZE':
      return 'Cada imagen no puede superar los 5 MB';
    case 'LIMIT_FILE_COUNT':
    case 'LIMIT_UNEXPECTED_FILE':
      return req.originalUrl?.includes('/avatar')
        ? 'Solo puedes subir una imagen de avatar'
        : 'Puedes subir como máximo 8 fotos por evento';
    default:
      return 'No se pudo subir la imagen';
  }
}

function errorMiddleware(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'Error interno del servidor';
  let details = err.details;
  const isAppError = err instanceof AppError;

  if (err.name === 'MulterError') {
    cleanupUploads(req);
    statusCode = 400;
    code = err.code;
    message = multerMessage(err.code, req);
    details = undefined;
  } else if (!isAppError) {
    if (statusCode >= 500) {
      console.error(err);
      return sendError(res, 500, 'INTERNAL_ERROR', 'Error interno del servidor');
    }
    if (err.type === 'entity.too.large') {
      statusCode = 413;
      code = 'PAYLOAD_TOO_LARGE';
      message = 'La petición es demasiado grande';
    } else {
      code = code === 'INTERNAL_SERVER_ERROR' ? 'BAD_REQUEST' : code;
      message = 'Petición inválida';
    }
    details = undefined;
  }

  if (statusCode >= 500) console.error(err);
  return sendError(res, statusCode, code, message, details);
}
module.exports = errorMiddleware;
