function successBody({ message, data = null, pagination } = {}) {
  const body = { success: true, message, data };
  if (pagination !== undefined) body.pagination = pagination;
  return body;
}

function errorBody(code, message, details) {
  return {
    success: false,
    message,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {})
    }
  };
}

function sendSuccess(res, { status = 200, message, data = null, pagination } = {}) {
  return res.status(status).json(successBody({ message, data, pagination }));
}

function sendError(res, statusCode, code, message, details) {
  return res.status(statusCode).json(errorBody(code, message, details));
}

module.exports = { successBody, errorBody, sendSuccess, sendError };
