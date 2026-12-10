const {
  isSimulatedPaymentsEnabled,
  assertSimulatedPaymentsEnabled,
  simulatedExternalId
} = require('./paymentSimulation.util');

const originalFlag = process.env.ENABLE_SIMULATED_PAYMENTS;
const originalNodeEnv = process.env.NODE_ENV;

function restore() {
  if (originalFlag === undefined) delete process.env.ENABLE_SIMULATED_PAYMENTS;
  else process.env.ENABLE_SIMULATED_PAYMENTS = originalFlag;
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
}

describe('simulated payments guard', () => {
  afterEach(restore);

  test('está activo con el flag en desarrollo/test', () => {
    process.env.ENABLE_SIMULATED_PAYMENTS = 'true';
    process.env.NODE_ENV = 'test';

    expect(isSimulatedPaymentsEnabled()).toBe(true);
    expect(() => assertSimulatedPaymentsEnabled()).not.toThrow();
  });

  test('está desactivado si el flag no es true', () => {
    process.env.ENABLE_SIMULATED_PAYMENTS = 'false';
    process.env.NODE_ENV = 'test';

    expect(isSimulatedPaymentsEnabled()).toBe(false);
    expect(() => assertSimulatedPaymentsEnabled()).toThrow(
      'Los pagos simulados están desactivados en este entorno'
    );
  });

  test('nunca está activo en producción', () => {
    process.env.ENABLE_SIMULATED_PAYMENTS = 'true';
    process.env.NODE_ENV = 'production';

    expect(isSimulatedPaymentsEnabled()).toBe(false);
    expect(() => assertSimulatedPaymentsEnabled()).toThrow(
      'Los pagos simulados están desactivados en este entorno'
    );
  });

  test('genera un identificador externo por proveedor', () => {
    expect(simulatedExternalId('paypal')).toMatch(/^sim_paypal_/);
    expect(simulatedExternalId('google')).toMatch(/^sim_google_/);
  });
});
