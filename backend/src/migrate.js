require('dotenv').config();

const { connectDatabase, disconnectDatabase } = require('./database/connection');
const { runMigrations } = require('./database/migrations');

async function migrate() {
  try {
    await connectDatabase();
    await runMigrations();
    console.log('Migraciones completadas');
  } finally {
    await disconnectDatabase();
  }
}

migrate()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
