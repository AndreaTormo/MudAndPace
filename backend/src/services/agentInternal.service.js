const { AppError } = require('../utils/appError');

function config() {
  return {
    baseUrl: (process.env.AGENT_IA_URL || 'http://localhost:3001').replace(/\/+$/, ''),
    key: process.env.INTERNAL_API_KEY,
    timeout: Number(process.env.AGENT_IA_TIMEOUT_MS || 3000)
  };
}

async function call(path, body) {
  const { baseUrl, key, timeout } = config();

  if (!key) {
    throw new AppError(
      'La comunicación interna con la IA no está configurada',
      503,
      'AGENT_UNAVAILABLE'
    );
  }

  let response;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Key': key
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout)
    });
  } catch (error) {
    console.error(`No se pudo contactar con backend_agent_ia (${path}):`, error.message);
    throw new AppError(
      'El servicio de automatización no está disponible',
      503,
      'AGENT_UNAVAILABLE'
    );
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status >= 500) {
      throw new AppError(
        'El servicio de automatización no está disponible',
        503,
        'AGENT_UNAVAILABLE'
      );
    }
    const error = payload?.error;
    throw new AppError(
      error?.message || 'Error del servicio de automatización',
      response.status,
      error?.code || 'AGENT_ERROR',
      error?.details
    );
  }

  return payload?.data ?? {};
}

function notifyWelcome(payload) {
  return call('/internal/notifications/welcome', payload);
}

function registerLoginFailure(payload) {
  return call('/internal/login/failure', payload);
}

function registerLoginSuccess(payload) {
  return call('/internal/login/success', payload);
}

function requestPasswordReset(payload) {
  return call('/internal/password/forgot', payload);
}

function resetPassword(payload) {
  return call('/internal/password/reset', payload);
}

function verifyLoginOtp(payload) {
  return call('/internal/login/verify-otp', payload);
}

module.exports = {
  notifyWelcome,
  registerLoginFailure,
  registerLoginSuccess,
  requestPasswordReset,
  resetPassword,
  verifyLoginOtp
};
