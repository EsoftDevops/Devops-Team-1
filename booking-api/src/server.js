// Starts the real server: connects to PostgreSQL and listens for requests.
const { config, checkConfig } = require('./config');
const { createPool } = require('./db');
const { createPgBookingRepository } = require('./repositories/pgBookingRepository');
const { createApp } = require('./app');

checkConfig();

const pool = createPool(config.databaseUrl);
const repository = createPgBookingRepository(pool);
const app = createApp({ repository, adminKey: config.adminKey, timeZone: config.timeZone });

const server = app.listen(config.port, () => {
  console.log(`Booking API listening on http://localhost:${config.port}`);
});

// Close cleanly when Docker stops the container
function shutdown() {
  console.log('Shutting down...');
  server.close(() => pool.end().then(() => process.exit(0)));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
