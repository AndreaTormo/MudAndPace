const { execFileSync } = require('child_process');

const MONGO_CONTAINER = process.env.MONGO_CONTAINER || 'trail-running-mongodb';
const MONGO_INIT_CONTAINER = process.env.MONGO_INIT_CONTAINER || 'trail-running-mongodb-init';

const MEMBER_STATES = {
  0: 'STARTUP',
  1: 'PRIMARY',
  2: 'SECONDARY',
  3: 'RECOVERING',
  5: 'STARTUP2',
  6: 'UNKNOWN',
  7: 'ARBITER',
  8: 'DOWN',
  9: 'ROLLBACK',
  10: 'REMOVED'
};

function docker(args) {
  return execFileSync('docker', args, { encoding: 'utf8' }).trim();
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function main() {
  let mongoState;
  try {
    mongoState = docker(['inspect', '-f', '{{.State.Status}}', MONGO_CONTAINER]);
  } catch {
    return fail('No se pudo consultar MongoDB. ¿Está Docker abierto?');
  }

  if (mongoState !== 'running') {
    console.error(`MongoDB no está en marcha (estado: ${mongoState}).`);
    return fail('Levántalo con: npm run mongo:up');
  }

  let initStatus = 'desconocido';
  try {
    const exitCode = docker(['inspect', '-f', '{{.State.ExitCode}}', MONGO_INIT_CONTAINER]);
    initStatus = `ExitCode=${exitCode}`;
  } catch {
    initStatus = 'contenedor de inicialización no encontrado';
  }

  const script = [
    'const s = rs.status();',
    'print(JSON.stringify({ set: s.set, state: s.myState, members: s.members.map(m => ({ name: m.name, state: m.stateStr, health: m.health })) }));'
  ].join(' ');

  let info;
  try {
    info = JSON.parse(docker(['exec', MONGO_CONTAINER, 'mongosh', '--quiet', '--eval', script]));
  } catch {
    console.error('MongoDB está en marcha, pero el replica set no responde.');
    console.error(`Revisa los logs: docker logs ${MONGO_INIT_CONTAINER}`);
    return fail('El backend puede fallar con transacciones (carrito).');
  }

  const stateName = MEMBER_STATES[info.state] || String(info.state);
  const ready = info.set === 'rs0' && info.state === 1;

  console.log(`Replica set: ${info.set || '(sin inicializar)'}`);
  console.log(`Estado del nodo: ${stateName}`);
  console.log(`mongodb-init: ${initStatus}`);
  for (const member of info.members || []) {
    console.log(`  - ${member.name}  ${member.state}  health=${member.health}`);
  }

  if (!ready) {
    return fail('El replica set rs0 no está PRIMARY; el backend puede fallar con transacciones (carrito).');
  }

  console.log('MongoDB listo: replica set rs0 PRIMARY.');
}

main();
