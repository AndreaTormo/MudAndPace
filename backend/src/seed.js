require('dotenv').config();

const { connectDatabase, disconnectDatabase } = require('./database/connection');
const { seedDatabase } = require('./database/seed');
const { ensureIndexes } = require('./database/indexes');

async function seed() {
  try {
    await connectDatabase();
    await ensureIndexes();
    const summary = await seedDatabase();
    console.log('Seed completado:', summary);
  } finally {
    await disconnectDatabase();
  }
}

seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
