const { connectDatabase, disconnectDatabase } = require('./connection');
const { seedDatabase } = require('./seed');

module.exports = { connectDatabase, disconnectDatabase, seedDatabase };
