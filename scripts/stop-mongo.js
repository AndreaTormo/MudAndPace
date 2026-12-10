const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const PID_PATH = path.join(ROOT, '.mongo', 'mongod.pid');
const PORT = Number(process.env.MONGO_LOCAL_PORT || 27017);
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

async function main() {
  const MongoClient = loadMongoClient();
  let stopped = false;

  if (MongoClient) {
    const client = new MongoClient(URI);
    try {
      await client.connect();
      console.log('Deteniendo MongoDB...');
      try {
        await client.db('admin').command({ shutdown: 1, force: true });
      } catch {}
      stopped = true;
    } catch {
      // No estaba en marcha por esta vía.
    } finally {
      await client.close().catch(() => {});
    }
  }

  try {
    const pid = Number(fs.readFileSync(PID_PATH, 'utf8').trim());
    if (Number.isInteger(pid) && pid > 0) {
      process.kill(pid);
      stopped = true;
    }
  } catch {}

  try {
    execFileSync('powershell', ['-NoProfile', '-Command', 'Stop-Service MongoDB'], {
      stdio: 'ignore'
    });
    stopped = true;
  } catch {}

  try {
    fs.rmSync(PID_PATH, { force: true });
  } catch {}

  if (stopped) {
    console.log('MongoDB detenido.');
  } else {
    console.log('No había ningún MongoDB que detener.');
  }
}

main();
