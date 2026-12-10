const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const MONGO_DIR = path.join(ROOT, '.mongo');
const DATA_DIR = process.env.MONGO_LOCAL_DBPATH || path.join(MONGO_DIR, 'data');
const LOG_PATH = path.join(MONGO_DIR, 'mongod.log');
const PID_PATH = path.join(MONGO_DIR, 'mongod.pid');
const PORT = Number(process.env.MONGO_LOCAL_PORT || 27017);
const REPLICA_SET = process.env.MONGO_REPLICA_SET || 'rs0';
const URI = `mongodb://localhost:${PORT}/?directConnection=true&serverSelectionTimeoutMS=1500`;

function loadMongoClient() {
  const candidates = ['mongodb', path.join(__dirname, '..', 'backend', 'node_modules', 'mongodb')];
  for (const id of candidates) {
    try {
      return require(id).MongoClient;
    } catch {}
  }
  return null;
}

function isPrimary(hello) {
  return Boolean(hello && hello.setName && (hello.isWritablePrimary || hello.ismaster));
}

async function hello() {
  const MongoClient = loadMongoClient();
  if (!MongoClient) return null;
  const client = new MongoClient(URI);
  try {
    await client.connect();
    const admin = client.db('admin');
    try {
      return await admin.command({ hello: 1 });
    } catch {
      return await admin.command({ isMaster: 1 });
    }
  } catch {
    return null;
  } finally {
    await client.close().catch(() => {});
  }
}

function findMongod() {
  if (process.env.MONGOD_BIN && fs.existsSync(process.env.MONGOD_BIN)) {
    return process.env.MONGOD_BIN;
  }
  try {
    const found = execFileSync('where', ['mongod'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)[0];
    if (found && fs.existsSync(found)) return found;
  } catch {}

  const base = 'C:\\Program Files\\MongoDB\\Server';
  if (fs.existsSync(base)) {
    const versions = fs
      .readdirSync(base)
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const version of versions) {
      const candidate = path.join(base, version, 'bin', 'mongod.exe');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function findSystemDataDir(bin) {
  if (process.env.MONGO_SYSTEM_DBPATH) {
    return fs.existsSync(process.env.MONGO_SYSTEM_DBPATH) ? process.env.MONGO_SYSTEM_DBPATH : null;
  }
  const binDir = path.dirname(bin);
  const serverDir = path.resolve(binDir, '..');
  const directData = path.join(serverDir, 'data');
  if (fs.existsSync(directData)) return directData;

  const cfg = path.join(binDir, 'mongod.cfg');
  if (fs.existsSync(cfg)) {
    const match = /^\s*dbPath:\s*(.+)$/m.exec(fs.readFileSync(cfg, 'utf8'));
    if (match) {
      const dbPath = match[1].trim();
      if (fs.existsSync(dbPath)) return dbPath;
    }
  }
  return null;
}

function prepareDataDir(systemDataDir) {
  fs.mkdirSync(MONGO_DIR, { recursive: true });
  if (fs.existsSync(DATA_DIR) && fs.readdirSync(DATA_DIR).length > 0) {
    return false;
  }

  if (systemDataDir && fs.existsSync(systemDataDir)) {
    console.log('Preparando datos de MongoDB (copia inicial de tu base local)...');
    const tmp = `${DATA_DIR}.tmp`;
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.cpSync(systemDataDir, tmp, { recursive: true });
      fs.renameSync(tmp, DATA_DIR);
      return true;
    } catch (error) {
      fs.rmSync(tmp, { recursive: true, force: true });
      console.warn(`No se pudieron copiar los datos existentes (${error.message}). Se usará una base nueva.`);
    }
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  return true;
}

function startMongod(bin) {
  fs.mkdirSync(MONGO_DIR, { recursive: true });
  const args = [
    '--dbpath',
    DATA_DIR,
    '--port',
    String(PORT),
    '--bind_ip',
    '127.0.0.1',
    '--replSet',
    REPLICA_SET,
    '--logpath',
    LOG_PATH,
    '--logappend'
  ];
  const child = spawn(bin, args, { detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  if (child.pid) fs.writeFileSync(PID_PATH, String(child.pid));
}

function logTail(lines = 20) {
  try {
    const content = fs.readFileSync(LOG_PATH, 'utf8').trim().split(/\r?\n/);
    return content.slice(-lines).join('\n');
  } catch {
    return '';
  }
}

async function waitReachable(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await hello();
    if (state) return state;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return null;
}

async function ensureReplicaSet() {
  const MongoClient = loadMongoClient();
  const client = new MongoClient(URI);
  try {
    await client.connect();
    const admin = client.db('admin');
    let state = await hello();

    if (state && !state.setName) {
      console.log(`Iniciando replica set "${REPLICA_SET}"...`);
      await admin.command({
        replSetInitiate: {
          _id: REPLICA_SET,
          members: [{ _id: 0, host: `localhost:${PORT}` }]
        }
      });
    }

    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      state = await hello();
      if (isPrimary(state)) {
        console.log(`MongoDB listo: replica set ${state.setName || REPLICA_SET} PRIMARY.`);
        return true;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    console.error('MongoDB arrancó pero el replica set no llegó a PRIMARY a tiempo.');
    return false;
  } catch (error) {
    console.error(`No se pudo inicializar el replica set: ${error.message}`);
    return false;
  } finally {
    await client.close().catch(() => {});
  }
}

async function main() {
  const current = await hello();
  if (current) {
    if (isPrimary(current)) {
      console.log(`MongoDB ya está en marcha (${current.setName} PRIMARY).`);
      return;
    }
    if (!current.setName) {
      console.error(
        'MongoDB responde en localhost:27017, pero está en modo standalone (sin replica set rs0).'
      );
      console.error(
        'Las transacciones de MongoDB requieren replica set. Detén el servicio MongoDB de Windows (Stop-Service MongoDB en PowerShell admin) para que npm start arranque el MongoDB local con rs0.'
      );
      process.exitCode = 1;
      return;
    }
    const ok = await ensureReplicaSet();
    process.exitCode = ok ? 0 : 1;
    return;
  }

  const bin = findMongod();
  if (!bin) {
    console.error('No se encontró mongod.exe. Instala MongoDB o usa npm run mongo:up (Docker).');
    process.exitCode = 1;
    return;
  }

  const systemDataDir = findSystemDataDir(bin);
  prepareDataDir(systemDataDir);

  console.log(`Arrancando MongoDB local (${bin})...`);
  startMongod(bin);

  const state = await waitReachable(30000);
  if (!state) {
    console.error('MongoDB no respondió a tiempo.');
    const tail = logTail();
    if (tail) console.error(`Últimas líneas de ${LOG_PATH}:\n${tail}`);
    process.exitCode = 1;
    return;
  }

  const ok = await ensureReplicaSet();
  process.exitCode = ok ? 0 : 1;
}

main();
