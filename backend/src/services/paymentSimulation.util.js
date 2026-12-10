const { randomUUID } = require('crypto');
const { AppError } = require('../utils/appError');

function isSimulatedPaymentsEnabled() {
  const flag = String(process.env.ENABLE_SIMULATED_PAYMENTS ?? '').trim().toLowerCase();
  return flag === 'true' && process.env.NODE_ENV !== 'production';
}

function assertSimulatedPaymentsEnabled() {
  if (!isSimulatedPaymentsEnabled()) {
    throw new AppError(
      'Los pagos simulados están desactivados en este entorno',
      404,
      'SIMULATED_PAYMENTS_DISABLED'
    );
  }
}

function simulatedExternalId(provider) {
  return `sim_${provider}_${randomUUID()}`;
}

module.exports = {
  isSimulatedPaymentsEnabled,
  assertSimulatedPaymentsEnabled,
  simulatedExternalId
};
