const path = require('path');
const { execFileSync } = require('child_process');

const MONGO_URI =
  process.env.MONGO_STATUS_URI ||
  'mongodb://localhost:27017/?directConnection=true&serverSelectionTimeoutMS=2000';
const MONGO_REPLICA_SET = process.env.MONGO_REPLICA_SET || 'rs0';
const MONGO_CONTAINER = process.env.MONGO_CONTAINER || 'trail-running-mongodb';
const MONGO_INIT_CONTAINER = process.env.MONGO_INIT_CONTAINER || 'trail-running-mongodb-init';

function loadMongoClient() {
  const candidates = ['mongodb', path.join(__dirname, '..', 'backend', 'node_modules', 'mongodb')];
  for (const id of candidates) {
    try {
      return require(id).MongoClient;
    } catch {}
  }
  return null;
}

function docker(args) {
  return execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

async function checkLocal() {
  const MongoClient = loadMongoClient();
  if (!MongoClient) {
    return {
      reachable: false,
      reason: 'driver de MongoDB no disponible (ejecuta npm install en backend/)'
    };
  }

  const client = new MongoClient(MONGO_URI);
  try {
    await client.connect();
    const admin = client.db('admin');
    let hello;
    try {
      hello = await admin.command({ hello: 1 });
    } catch {
      hello = await admin.command({ isMaster: 1 });
    }
    return { reachable: true, hello };
  } catch (error) {
    return { reachable: false, reason: error.message };
  } finally {
    await client.close().catch(() => {});
  }
}

function checkDocker() {
  let state;
  try {
    state = docker(['inspect', '-f', '{{.State.Status}}', MONGO_CONTAINER]);
  } catch {
    return { available: false, running: false };
  }

  let initStatus = 'contenedor de inicialización no encontrado';
  try {
    const exitCode = docker(['inspect', '-f', '{{.State.ExitCode}}', MONGO_INIT_CONTAINER]);
    initStatus = `ExitCode=${exitCode}`;
  } catch {}

  return { available: true, running: state === 'running', state, initStatus };
}

function reportReplicaSet(hello, source) {
  const isPrimary = Boolean(hello.isWritablePrimary || hello.ismaster);
  const setName = hello.setName;

  console.log(`MongoDB (${source}): ${MONGO_URI}`);
  console.log(`Replica set: ${setName || '(sin inicializar)'}`);
  console.log(`Estado del nodo: ${isPrimary ? 'PRIMARY' : 'no PRIMARY'}`);
  for (const host of hello.hosts || []) {
    console.log(`  - ${host}${host === hello.primary ? '  PRIMARY' : ''}`);
  }

  if (!setName) {
    return fail(
      'MongoDB está en marcha pero NO es un replica set. El carrito usa transacciones y necesita rs0.'
    );
  }

  if (setName !== MONGO_REPLICA_SET) {
    return fail(`El replica set es "${setName}" pero se esperaba "${MONGO_REPLICA_SET}".`);
  }

  if (!isPrimary) {
    return fail('El replica set rs0 no está PRIMARY; el backend puede fallar con transacciones (carrito).');
  }

  console.log(`MongoDB listo: replica set ${MONGO_REPLICA_SET} PRIMARY.`);
}

async function main() {
  const local = await checkLocal();
  if (local.reachable) {
    return reportReplicaSet(local.hello, 'local/Docker en localhost:27017');
  }

  console.log(`MongoDB no responde en localhost:27017 (${local.reason}).`);

  const dockerState = checkDocker();
  if (dockerState.running) {
    console.error('El contenedor de Docker está en marcha, pero el puerto 27017 no responde.');
    console.error(`Revisa los logs: docker logs ${MONGO_INIT_CONTAINER}`);
  } else if (dockerState.available) {
    console.error(`Contenedor Docker "${MONGO_CONTAINER}" no está en marcha (estado: ${dockerState.state}).`);
    console.error(`mongodb-init: ${dockerState.initStatus}`);
  }

  return fail(
    'No hay MongoDB en marcha. Arranca el local con: npm run mongo:local:start (PowerShell admin) o el de Docker con: npm run mongo:up'
  );
}

main();
