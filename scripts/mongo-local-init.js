const path = require('path');

const MONGO_URI =
  process.env.MONGO_STATUS_URI ||
  'mongodb://localhost:27017/?directConnection=true&serverSelectionTimeoutMS=3000';
const MONGO_REPLICA_SET = process.env.MONGO_REPLICA_SET || 'rs0';
const MEMBER_HOST = process.env.MONGO_REPLICA_HOST || 'localhost:27017';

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
  return Boolean(hello.isWritablePrimary || hello.ismaster);
}

async function getHello(admin) {
  try {
    return await admin.command({ hello: 1 });
  } catch {
    return await admin.command({ isMaster: 1 });
  }
}

async function main() {
  const MongoClient = loadMongoClient();
  if (!MongoClient) {
    console.error('Driver de MongoDB no disponible (ejecuta npm install en backend/).');
    process.exitCode = 1;
    return;
  }

  const client = new MongoClient(MONGO_URI);
  try {
    await client.connect();
    const admin = client.db('admin');
    const hello = await getHello(admin);

    if (hello.setName) {
      console.log(
        `El replica set "${hello.setName}" ya está inicializado (${isPrimary(hello) ? 'PRIMARY' : 'no PRIMARY'}).`
      );
      if (!isPrimary(hello)) process.exitCode = 1;
      return;
    }

    console.log(`Iniciando replica set "${MONGO_REPLICA_SET}"...`);
    await admin.command({
      replSetInitiate: {
        _id: MONGO_REPLICA_SET,
        members: [{ _id: 0, host: MEMBER_HOST }]
      }
    });

    for (let tries = 0; tries < 30; tries++) {
      const state = await getHello(admin).catch(() => ({}));
      if (isPrimary(state)) {
        console.log(`Replica set "${MONGO_REPLICA_SET}" PRIMARY.`);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    console.error('El replica set se inició pero no llegó a PRIMARY a tiempo.');
    process.exitCode = 1;
  } catch (error) {
    console.error(`No se pudo inicializar el replica set: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await client.close().catch(() => {});
  }
}

main();
